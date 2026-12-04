import { Controller, Post, Req, Res, Logger } from '@nestjs/common';
import * as Sentry from '@sentry/nestjs';
import type { Request, Response } from 'express';
import { db } from '@matproof/db';
import { sendPaymentFailedEmail } from '@matproof/email/lib/payment-failed';
import { sendSubscriptionDeletedEmail } from '@matproof/email/lib/subscription-deleted';
import { recordAdsConversionForOrg } from '../ads/ads-attribution.util';
import {
  isCompliancePlanSubscription,
  resolveCompliancePlan,
} from '../plan-billing/plan-prices';
import { StripeService } from './stripe.service';
import type Stripe from 'stripe';
import { Public } from '../auth/public.decorator';

const APP_URL =
  process.env.NEXT_PUBLIC_APP_ENV === 'production'
    ? 'https://app.matproof.com'
    : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

async function lookupOrgOwner(organizationId: string) {
  const owner = await db.member.findFirst({
    where: {
      organizationId,
      role: { contains: 'owner' },
    },
    include: { user: true },
    orderBy: { createdAt: 'asc' },
  });
  if (!owner?.user) return null;
  return {
    email: owner.user.email,
    name: owner.user.name || owner.user.email?.split('@')[0] || 'there',
  };
}

/**
 * Stripe Webhook Handler
 *
 * Receives events from Stripe and updates organization billing state.
 * This is the server-side safety net — even if the frontend callback
 * fails (user closes browser), the subscription state stays in sync.
 *
 * Required env var: STRIPE_WEBHOOK_SECRET (whsec_...)
 * Stripe Dashboard → Webhooks → Add endpoint:
 *   URL: https://api.matproof.com/v1/stripe/webhook
 *   Events: checkout.session.completed, customer.subscription.created,
 *           customer.subscription.updated, customer.subscription.deleted,
 *           invoice.payment_failed
 */
/**
 * Stripe webhook: authenticated by Stripe's signature header, verified in the
 * handler. Third-party senders have no session or API key. Marked @Public
 * deliberately.
 */
@Public()
@Controller('stripe')
export class StripeWebhookController {
  private readonly logger = new Logger(StripeWebhookController.name);

  constructor(private readonly stripeService: StripeService) {}

  @Post('webhook')
  async handleWebhook(@Req() req: Request, @Res() res: Response) {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!webhookSecret) {
      this.logger.warn('STRIPE_WEBHOOK_SECRET not set — webhook disabled');
      return res.status(200).json({ received: true, skipped: true });
    }

    const signature = req.headers['stripe-signature'] as string;
    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    let event: Stripe.Event;
    try {
      const stripe = this.stripeService.getClient();
      // Use raw body for signature verification.
      // constructEventAsync is required under Bun (Web Crypto path); the sync
      // variant throws "SubtleCryptoProvider cannot be used in a synchronous context".
      const rawBody = (req as any).rawBody ?? req.body;
      event = await stripe.webhooks.constructEventAsync(
        rawBody,
        signature,
        webhookSecret,
      );
    } catch (err) {
      this.logger.error(
        `Webhook signature verification failed: ${(err as Error).message}`,
      );
      // Signature failures could indicate a misconfigured webhook
      // secret or an attacker probing the endpoint — either way it's
      // worth surfacing in Sentry rather than only writing to logs.
      Sentry.captureException(err, {
        tags: { stripeWebhookStage: 'verifySignature' },
      });
      return res.status(400).json({ error: 'Invalid signature' });
    }

    this.logger.log(`Stripe webhook received: ${event.type} (${event.id})`);

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleCheckoutCompleted(
            event.data.object as Stripe.Checkout.Session,
          );
          break;
        // created is handled like updated: same idempotent mirror of plan,
        // access and trial_end. Covers a subscription whose checkout event
        // was missed or arrives later.
        case 'customer.subscription.created': {
          // Only mirror a live subscription. An `incomplete` one (3DS pending)
          // must not revoke a legacy trial org's access; the follow-up
          // updated event carries the final state.
          const created = event.data.object as Stripe.Subscription;
          if (created.status === 'active' || created.status === 'trialing') {
            await this.handleSubscriptionUpdated(created);
          }
          break;
        }
        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(
            event.data.object as Stripe.Subscription,
          );
          break;
        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(
            event.data.object as Stripe.Subscription,
          );
          break;
        case 'invoice.payment_failed':
          await this.handlePaymentFailed(event.data.object as Stripe.Invoice);
          break;
        default:
          this.logger.log(`Unhandled event type: ${event.type}`);
      }
    } catch (err) {
      this.logger.error(
        `Error processing ${event.type}: ${(err as Error).message}`,
        (err as Error).stack,
      );
      // Returning 200 prevents Stripe from retrying, which means a
      // silent log entry is the only record of the failure unless
      // we forward to Sentry. These errors are revenue-impacting
      // (billing state goes out of sync) so they must not disappear.
      Sentry.captureException(err, {
        tags: {
          stripeWebhookStage: 'processEvent',
          stripeEventType: event.type,
        },
        extra: { stripeEventId: event.id },
      });
      return res
        .status(200)
        .json({ received: true, error: (err as Error).message });
    }

    return res.status(200).json({ received: true });
  }

  /**
   * checkout.session.completed
   * Safety net for the frontend callback. If handle-success already ran,
   * this is a no-op (idempotent). Handles both subscription and setup modes.
   */
  private async handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const organizationId =
      session.metadata?.organizationId ?? session.client_reference_id;
    if (!organizationId) {
      this.logger.warn(
        'checkout.session.completed: no organizationId in metadata',
      );
      return;
    }

    const stripeCustomerId = session.customer as string;

    // Handle setup mode (card collection only, no subscription)
    if (session.mode === 'setup') {
      await db.organizationBilling.upsert({
        where: { organizationId },
        create: {
          organizationId,
          stripeCustomerId,
          cardCollected: true,
        },
        update: {
          stripeCustomerId,
          cardCollected: true,
        },
      });

      this.logger.log(
        `checkout.session.completed (setup): org ${organizationId} card collected`,
      );
      return;
    }

    // Handle subscription mode
    if (session.mode !== 'subscription') return;

    // Pentest checkouts share this endpoint but are handled by the
    // stripe-pentest webhook on app.matproof.com. Skip them here.
    if (session.metadata?.productType === 'pentest') {
      this.logger.log(
        `checkout.session.completed: skipping pentest event for org ${organizationId}`,
      );
      return;
    }

    const subscriptionId = session.subscription as string;
    if (!subscriptionId) return;

    // Fetch the subscription to get plan details
    const stripe = this.stripeService.getClient();
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const priceId = subscription.items.data[0]?.price.id;
    if (!this.isMainPlan(priceId, subscription.metadata)) {
      this.logger.log(
        `checkout.session.completed: skipping non-main-plan price ${priceId} for org ${organizationId}`,
      );
      return;
    }
    const plan = this.resolvePlan(priceId, subscription.metadata);

    // Stripe owns the trial window: mirror trial_end verbatim, null included.
    // A subscription bought without a Stripe trial ends the org's app-side
    // signup trial, so the countdown banner stops running for a paying
    // customer. Access is gated on cardCollected from here on.
    const trialEnd = subscription.trial_end
      ? new Date(subscription.trial_end * 1000)
      : null;

    // Check if compliance is being added to a previously pentest-only org —
    // in that case, re-trigger onboarding so the customer picks frameworks.
    const currentOrg = await db.organization.findUnique({
      where: { id: organizationId },
      select: { hasComplianceAccess: true, onboardingCompleted: true },
    });
    const needsOnboardingRetrigger =
      !currentOrg?.hasComplianceAccess &&
      currentOrg?.onboardingCompleted === true;

    // Idempotent update
    await db.organization.update({
      where: { id: organizationId },
      data: {
        plan,
        hasAccess: true,
        hasComplianceAccess: true,
        trialEndsAt: trialEnd,
        ...(needsOnboardingRetrigger && { onboardingCompleted: false }),
      },
    });

    await db.organizationBilling.upsert({
      where: { organizationId },
      create: {
        organizationId,
        stripeCustomerId,
        stripeSubscriptionId: subscriptionId,
        cardCollected: true,
      },
      update: {
        stripeCustomerId,
        stripeSubscriptionId: subscriptionId,
        cardCollected: true,
      },
    });

    // Google Ads offline conversion (6-month plan value). Idempotent on
    // subscription id — the app-side stripe-pentest webhook seeing the same
    // checkout records nothing extra. Never throws.
    // Card-upfront trial start (moved here from signup). Idempotent on the
    // org id, so a legacy org that logged trial_start at signup gets nothing extra.
    if (subscription.status === 'trialing') {
      await recordAdsConversionForOrg({
        organizationId,
        eventName: 'trial_start',
        sourceId: organizationId,
        valueCents: 10_000,
      });
    }

    await recordAdsConversionForOrg({
      organizationId,
      eventName: 'compliance_sub_start',
      sourceId: subscriptionId,
      valueCents: plan === 'professional' ? 720_000 : 288_000,
    });

    this.logger.log(
      `checkout.session.completed: org ${organizationId} → ${plan}`,
    );
  }

  /**
   * customer.subscription.updated
   * Handles plan changes, trial end, and status changes.
   */
  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    const priceId = subscription.items.data[0]?.price.id;
    if (!this.isMainPlan(priceId, subscription.metadata)) {
      // Pentest subscriptions are handled by the stripe-pentest webhook.
      return;
    }

    const billing = await db.organizationBilling.findFirst({
      where: { stripeSubscriptionId: subscription.id },
    });

    // Fallback: find by customer ID
    const orgBilling =
      billing ??
      (await db.organizationBilling.findFirst({
        where: { stripeCustomerId: subscription.customer as string },
      }));

    if (!orgBilling) {
      this.logger.warn(
        `subscription.updated: no billing record for subscription ${subscription.id}`,
      );
      return;
    }

    const plan = this.resolvePlan(priceId, subscription.metadata);
    const isActive =
      subscription.status === 'active' || subscription.status === 'trialing';

    // Stripe is the system of record for the trial window, so mirror trial_end
    // on every update — including null, for a subscription that has no trial.
    // Without this the two drift apart: extending a trial in the Stripe
    // dashboard left `trialEndsAt` on the old date, and the app kept bouncing
    // the customer to /upgrade while Stripe still considered them `trialing`.
    // Clearing to null is safe. The app-only 14-day trial set at signup has no
    // Stripe subscription and never reaches this handler, and customers past
    // their trial are gated on `cardCollected`, not on `trialEndsAt`.
    const trialEnd = subscription.trial_end
      ? new Date(subscription.trial_end * 1000)
      : null;

    await db.organization.update({
      where: { id: orgBilling.organizationId },
      data: {
        plan,
        hasAccess: isActive,
        hasComplianceAccess: isActive,
        trialEndsAt: trialEnd,
      },
    });

    // Update subscription ID if it changed
    await db.organizationBilling.update({
      where: { organizationId: orgBilling.organizationId },
      data: { stripeSubscriptionId: subscription.id },
    });

    this.logger.log(
      `subscription.updated: org ${orgBilling.organizationId} → ${plan} (${subscription.status}), trialEndsAt=${trialEnd?.toISOString() ?? 'null'}`,
    );
  }

  /**
   * customer.subscription.deleted
   * Downgrade to free plan when subscription is cancelled, then send a
   * win-back email so the customer hears about it from us — not just from
   * a silent dashboard change. Stripe sends nothing automatically here.
   */
  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const priceId = subscription.items.data[0]?.price.id;
    if (!this.isMainPlan(priceId, subscription.metadata)) {
      // Pentest subscriptions are handled by the stripe-pentest webhook.
      return;
    }

    const billing = await db.organizationBilling.findFirst({
      where: { stripeSubscriptionId: subscription.id },
    });

    const orgBilling =
      billing ??
      (await db.organizationBilling.findFirst({
        where: { stripeCustomerId: subscription.customer as string },
      }));

    if (!orgBilling) {
      this.logger.warn(
        `subscription.deleted: no billing record for subscription ${subscription.id}`,
      );
      return;
    }

    const org = await db.organization.update({
      where: { id: orgBilling.organizationId },
      data: {
        plan: 'free',
        hasAccess: false,
        hasComplianceAccess: false,
      },
    });

    this.logger.log(
      `subscription.deleted: org ${orgBilling.organizationId} downgraded to free`,
    );

    // Fire-and-forget email — don't block webhook ACK on it.
    const owner = await lookupOrgOwner(orgBilling.organizationId);
    if (owner?.email) {
      const cancelReason = (
        subscription.cancellation_details?.reason ?? ''
      ).toString();
      const reason: 'customer' | 'payment_failed' =
        cancelReason === 'payment_failed' ? 'payment_failed' : 'customer';
      const locale = (org.policyLanguage === 'de' ? 'de' : 'en') as 'de' | 'en';
      sendSubscriptionDeletedEmail({
        name: owner.name,
        email: owner.email,
        organizationName: org.name,
        reactivateUrl: `${APP_URL}/${locale}/upgrade/${orgBilling.organizationId}`,
        reason,
        locale,
      }).catch((err) => {
        this.logger.error(
          `subscription.deleted: email failed for ${owner.email}: ${(err as Error).message}`,
        );
      });
    } else {
      this.logger.warn(
        `subscription.deleted: no owner email for org ${orgBilling.organizationId}`,
      );
    }
  }

  /**
   * invoice.payment_failed
   * Log the failure, then on the FIRST attempt only, send a personal
   * recovery email from Malte. Don't revoke access — Stripe Smart Retries
   * handles ~3 weeks of retries before giving up; the final cancellation
   * fires `customer.subscription.deleted` which sends its own email.
   *
   * We email only on `attempt_count === 1` so the customer doesn't get
   * the same email 4 times across Stripe's retry schedule. The Stripe
   * dashboard sends its own plain "card declined" notice on every retry
   * (if customer emails are enabled); ours adds the personal recovery
   * angle on top.
   */
  private async handlePaymentFailed(invoice: Stripe.Invoice) {
    const customerId = invoice.customer as string;
    const billing = await db.organizationBilling.findFirst({
      where: { stripeCustomerId: customerId },
    });

    if (!billing) {
      this.logger.warn(
        `invoice.payment_failed: no billing record for customer ${customerId}`,
      );
      return;
    }

    this.logger.warn(
      `invoice.payment_failed: org ${billing.organizationId}, invoice ${invoice.id}, ` +
        `amount ${invoice.amount_due / 100} ${invoice.currency?.toUpperCase()}, ` +
        `attempt ${invoice.attempt_count}`,
    );

    if (invoice.attempt_count !== 1) {
      this.logger.log(
        `invoice.payment_failed: skipping email (attempt ${invoice.attempt_count})`,
      );
      return;
    }

    // Fire-and-forget email — don't block webhook ACK on it.
    const owner = await lookupOrgOwner(billing.organizationId);
    if (!owner?.email) {
      this.logger.warn(
        `invoice.payment_failed: no owner email for org ${billing.organizationId}`,
      );
      return;
    }

    const org = await db.organization.findUnique({
      where: { id: billing.organizationId },
      select: { name: true, policyLanguage: true },
    });
    if (!org) return;

    const locale = (org.policyLanguage === 'de' ? 'de' : 'en') as 'de' | 'en';
    const amount = (invoice.amount_due / 100).toFixed(2);
    sendPaymentFailedEmail({
      name: owner.name,
      email: owner.email,
      organizationName: org.name,
      amount,
      billingUrl: `${APP_URL}/${locale}/upgrade/${billing.organizationId}`,
      locale,
    }).catch((err) => {
      this.logger.error(
        `invoice.payment_failed: email failed for ${owner.email}: ${(err as Error).message}`,
      );
    });
  }

  // Main plan price ID → plan. The legacy map (legacy customers … keep
  // resolving through it), the env-driven self-serve prices and any
  // subscription stamped productType=compliance live in
  // ../plan-billing/plan-prices.ts. Mirrors the app-side stripe-pentest
  // webhook. Anything else (e.g. pentest) is skipped here.
  private isMainPlan(priceId?: string, metadata?: Record<string, string> | null): boolean {
    return isCompliancePlanSubscription(priceId, metadata);
  }

  private resolvePlan(
    priceId?: string,
    metadata?: Record<string, string> | null,
  ): 'starter' | 'professional' | 'enterprise' {
    return resolveCompliancePlan(priceId, metadata);
  }
}
