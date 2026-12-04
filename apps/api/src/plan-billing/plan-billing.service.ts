import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { db } from '@matproof/db';
import { sendPlanUpgradeEmail } from '@matproof/email';
import type Stripe from 'stripe';
import { recordAdsConversionForOrg } from '../ads/ads-attribution.util';
import { StripeService } from '../stripe/stripe.service';
import { createMatproofPortalSession } from '../stripe/stripe-portal-configuration';

import {
  getSelfServePriceId,
  selfServeLookupKey,
  LEGACY_PRICE_IDS,
  SELF_SERVE_PRICE_CENTS,
  resolveFairMonthlyCents,
  resolveCheckoutTrial,
  resolveCompliancePlan,
  type CheckoutTrial,
  type IntervalKey,
  type PlanKey,
} from './plan-prices';
import { withBillingReturnParam } from './billing-return-url';

/** Legacy price map, kept for plan resolution of old subscriptions. */
const PRICE_IDS = LEGACY_PRICE_IDS;

/** Days before the card-trial end in which the trial-save offer may show. */
const TRIAL_SAVE_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;

export const PLAN_LIMITS: Record<string, Record<string, number>> = {
  free: { framework: 1, member: 3, integration: 0, questionnairePerMonth: 0 },
  starter: { framework: 1, member: 10, integration: 10, questionnairePerMonth: 5 },
  professional: { framework: 3, member: 50, integration: 100, questionnairePerMonth: 50 },
  enterprise: {
    framework: Infinity,
    member: Infinity,
    integration: Infinity,
    questionnairePerMonth: Infinity,
  },
};

@Injectable()
export class PlanBillingService {
  private readonly logger = new Logger(PlanBillingService.name);

  constructor(private readonly stripeService: StripeService) {}

  /**
   * Validates that a URL belongs to the configured app origin.
   * Prevents open redirect via user-controlled Stripe redirect URLs.
   */
  private validateRedirectUrl(url: string): void {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL;
    if (!appUrl) {
      throw new BadRequestException('App URL is not configured on the server.');
    }

    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new BadRequestException('Invalid redirect URL.');
    }

    const allowedOrigin = new URL(appUrl).origin;
    if (parsed.origin !== allowedOrigin) {
      throw new BadRequestException('Redirect URL must belong to the application origin.');
    }
  }

  async createCheckoutSession(
    organizationId: string,
    plan: PlanKey,
    interval: IntervalKey,
    successUrl: string,
    cancelUrl: string,
    offer?: 'trial_save',
    monthlyEur?: number,
  ): Promise<{ url: string }> {
    this.validateRedirectUrl(successUrl);
    this.validateRedirectUrl(cancelUrl);

    if (!PRICE_IDS[plan]?.[interval]) {
      throw new BadRequestException(`Invalid plan "${plan}" or interval "${interval}".`);
    }

    const stripe = this.stripeService.getClient();

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        name: true,
        isDemo: true,
        hasAccess: true,
        trialEndsAt: true,
        monthlyPriceCents: true,
      },
    });
    if (!org) {
      throw new NotFoundException('Organization not found.');
    }
    if (org.isDemo) {
      throw new ForbiddenException('Billing is disabled in the demo workspace.');
    }

    // Dub partner-program attribution (unchanged).
    const founder = await db.member.findFirst({
      where: { organizationId },
      orderBy: { id: 'asc' },
      take: 1,
      select: { userId: true },
    });
    const dubCustomerExternalId = founder?.userId;

    const existingBilling = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    // ── Price ──────────────────────────────────────────────────────────
    // Admin override (Organization.monthlyPriceCents) wins: an inline price
    // on the same Stripe product as the self-serve tier. Otherwise the
    // self-serve list price from env. Legacy prices are never used for new
    // checkouts, but stay mapped in the webhooks for existing subscribers.
    // Then the customer's own "pay what is fair" amount, inside the plan range.
    const fairCents = resolveFairMonthlyCents(plan, monthlyEur);
    if (fairCents === 'invalid') {
      throw new BadRequestException('This price is not available for this plan.');
    }
    const adminPriceCents =
      org.monthlyPriceCents && org.monthlyPriceCents > 0 ? org.monthlyPriceCents : null;
    const chosenMonthlyCents = adminPriceCents ?? fairCents;
    const lineItem = await this.buildLineItem(plan, interval, chosenMonthlyCents);

    // ── Trial: one trial only (plan §5a) ───────────────────────────────
    const trial = resolveCheckoutTrial({
      now: new Date(),
      trialEndsAt: org.trialEndsAt,
      hasAccess: org.hasAccess,
      hadSubscription: !!existingBilling?.stripeSubscriptionId,
    });

    // ── Rule-based offer (plan §5.5) ───────────────────────────────────
    let couponId: string | null = null;
    if (offer === 'trial_save') {
      const eligible = await this.isTrialSaveEligible(organizationId);
      if (!eligible.eligible || interval !== 'yearly') {
        throw new BadRequestException('This offer is not available for this organization.');
      }
      couponId = eligible.couponId;
    }

    let customerId: string;
    if (existingBilling) {
      customerId = existingBilling.stripeCustomerId;
    } else {
      const customer = await stripe.customers.create({
        name: org.name ?? undefined,
        metadata: { organizationId },
      });
      customerId = customer.id;
    }

    await db.organizationBilling.upsert({
      where: { organizationId },
      create: { organizationId, stripeCustomerId: customerId },
      update: { stripeCustomerId: customerId },
    });

    // Stamped on the subscription so both webhooks recognise it as the
    // compliance plan, whatever the price (self-serve, custom, future).
    const subscriptionMetadata: Record<string, string> = {
      organizationId,
      plan,
      interval,
      productType: 'compliance',
      ...(couponId && { trialSaveOffer: 'used' }),
      ...(!adminPriceCents && fairCents && { fairPriceMonthlyEur: String(fairCents / 100) }),
    };

    const { amountCents, ...stripeLineItem } = lineItem;
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [stripeLineItem],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        organizationId,
        plan,
        interval,
        productType: 'compliance',
        trialKind: trial.kind,
        ...(dubCustomerExternalId && { dubCustomerExternalId }),
      },
      // Stripe rejects allow_promotion_codes together with discounts.
      ...(couponId
        ? { discounts: [{ coupon: couponId }] }
        : { allow_promotion_codes: true }),
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      automatic_tax: { enabled: process.env.STRIPE_TAX_ENABLED === 'true' },
      // Card upfront, always — also for a €0-today trial.
      payment_method_collection: 'always',
      ...(trial.kind !== 'none' && {
        custom_text: {
          submit: {
            message: this.chargeDateMessage(trial, amountCents, interval),
          },
        },
      }),
      subscription_data: {
        metadata: subscriptionMetadata,
        ...this.trialParams(trial),
      },
    });

    if (!session.url) {
      throw new BadRequestException('Failed to create Stripe Checkout session URL.');
    }

    this.logger.log(
      `checkout created: org ${organizationId} plan=${plan}/${interval} trial=${trial.kind}` +
        (org.monthlyPriceCents ? ` customPrice=${org.monthlyPriceCents}` : '') +
        (!adminPriceCents && fairCents ? ` fairPrice=${fairCents}` : '') +
        (couponId ? ' offer=trial_save' : ''),
    );

    // Admin signup funnel: first checkout only. Never block the redirect on it.
    await db.organization
      .updateMany({
        where: { id: organizationId, checkoutStartedAt: null },
        data: { checkoutStartedAt: new Date() },
      })
      .catch((err: unknown) =>
        this.logger.warn(`checkoutStartedAt not saved for org ${organizationId}: ${String(err)}`),
      );

    return { url: session.url };
  }

  /** Stripe subscription_data trial fields for a resolved trial. */
  private trialParams(
    trial: CheckoutTrial,
  ): Partial<Stripe.Checkout.SessionCreateParams.SubscriptionData> {
    if (trial.kind === 'trial_period_days') {
      return {
        trial_period_days: trial.days,
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
      };
    }
    if (trial.kind === 'trial_end') {
      return {
        trial_end: Math.floor(trial.trialEnd.getTime() / 1000),
        trial_settings: { end_behavior: { missing_payment_method: 'cancel' } },
      };
    }
    return {};
  }

  /** "€0 today. On 12 Nov 2026 we charge €290. …" — shown above the pay button. */
  private chargeDateMessage(
    trial: CheckoutTrial,
    amountCents: number,
    interval: IntervalKey,
  ): string {
    const chargeDate =
      trial.kind === 'trial_end'
        ? trial.trialEnd
        : trial.kind === 'trial_period_days'
          ? new Date(Date.now() + trial.days * 24 * 60 * 60 * 1000)
          : new Date();
    const date = chargeDate.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const amount = `€${(amountCents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
    const per = interval === 'yearly' ? ' per year' : ' per month';
    return `€0 today. On ${date} we charge ${amount}${per} (plus VAT where it applies). We email you 3 days and 1 day before. Cancel in 1 click.`;
  }

  /**
   * Line item for a compliance checkout. Throws when the self-serve price
   * IDs are not configured (never silently falls back to a legacy price,
   * which would charge more than the page shows).
   */
  private async buildLineItem(
    plan: PlanKey,
    interval: IntervalKey,
    customMonthlyPriceCents: number | null,
  ): Promise<Stripe.Checkout.SessionCreateParams.LineItem & { amountCents: number }> {
    const listPriceId =
      getSelfServePriceId(plan, interval) ?? (await this.ensureSelfServePrice(plan, interval));
    if (!listPriceId) {
      throw new BadRequestException(
        'Checkout is not available right now. Please contact malte@matproof.com.',
      );
    }

    const stripe = this.stripeService.getClient();

    if (customMonthlyPriceCents && customMonthlyPriceCents > 0) {
      // Reuse the product behind the list price so reporting stays grouped.
      const listPrice = await stripe.prices.retrieve(listPriceId);
      const productId =
        typeof listPrice.product === 'string' ? listPrice.product : listPrice.product.id;
      const unitAmount =
        interval === 'yearly' ? customMonthlyPriceCents * 10 : customMonthlyPriceCents;
      return {
        price_data: {
          currency: 'eur',
          product: productId,
          unit_amount: unitAmount,
          tax_behavior: 'exclusive',
          recurring: { interval: interval === 'yearly' ? 'year' : 'month' },
        },
        quantity: 1,
        amountCents: unitAmount,
      };
    }

    return {
      price: listPriceId,
      quantity: 1,
      amountCents: SELF_SERVE_PRICE_CENTS[plan][interval],
    };
  }

  /** lookup_key → price ID, so the Stripe lookup runs once per process. */
  private readonly selfServePriceCache = new Map<string, string>();

  /**
   * Find the self-serve price by its lookup_key, or create it once with the
   * account's own key (test key on staging, live key on prod). Used when the
   * STRIPE_PRICE_*_SS_* env vars are not set, so no manual Stripe setup is
   * needed. The amount always comes from SELF_SERVE_PRICE_CENTS.
   */
  private async ensureSelfServePrice(plan: PlanKey, interval: IntervalKey): Promise<string | null> {
    const lookupKey = selfServeLookupKey(plan, interval);
    const cached = this.selfServePriceCache.get(lookupKey);
    if (cached) return cached;

    const stripe = this.stripeService.getClient();
    const find = async () =>
      (await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 })).data[0];

    try {
      let price = await find();
      if (!price) {
        const product = await this.selfServeProductId(stripe, plan);
        try {
          price = await stripe.prices.create({
            product,
            currency: 'eur',
            unit_amount: SELF_SERVE_PRICE_CENTS[plan][interval],
            recurring: { interval: interval === 'yearly' ? 'year' : 'month' },
            lookup_key: lookupKey,
            nickname: `Self-serve ${plan} ${interval}`,
            tax_behavior: 'exclusive',
            metadata: { matproofPlan: plan, interval, productType: 'compliance', selfServe: 'true' },
          });
          this.logger.log(`Created self-serve price ${lookupKey} → ${price.id}`);
        } catch (err) {
          // Another instance created it first (lookup_key is unique).
          price = await find();
          if (!price) throw err;
        }
      }
      this.selfServePriceCache.set(lookupKey, price.id);
      return price.id;
    } catch (err) {
      this.logger.error(`Could not resolve self-serve price ${lookupKey}: ${String(err)}`);
      return null;
    }
  }

  /** Product for a self-serve plan: the legacy product if it exists (live), else find or create one. */
  private async selfServeProductId(stripe: Stripe, plan: PlanKey): Promise<string> {
    try {
      const legacy = await stripe.prices.retrieve(LEGACY_PRICE_IDS[plan].monthly);
      return typeof legacy.product === 'string' ? legacy.product : legacy.product.id;
    } catch {
      // Test mode has no legacy live prices.
    }
    const found = await stripe.products.search({
      query: `metadata['matproofSelfServePlan']:'${plan}' AND active:'true'`,
      limit: 1,
    });
    if (found.data[0]) return found.data[0].id;
    const created = await stripe.products.create({
      name: plan === 'starter' ? 'Matproof Starter' : 'Matproof Professional',
      metadata: { matproofSelfServePlan: plan, productType: 'compliance' },
    });
    return created.id;
  }

  /**
   * Trial-save offer (plan §5.5): one-time coupon for an org whose card
   * trial ended or was cancelled without converting, and that actually used
   * the product (≥ 1 integration connected). Hidden unless
   * STRIPE_COUPON_TRIAL_SAVE is set. Yearly only.
   */
  async isTrialSaveEligible(
    organizationId: string,
  ): Promise<{ eligible: false } | { eligible: true; couponId: string }> {
    const couponId = process.env.STRIPE_COUPON_TRIAL_SAVE?.trim();
    if (!couponId) return { eligible: false };

    const [org, billing, integrations] = await Promise.all([
      db.organization.findUnique({
        where: { id: organizationId },
        select: { hasAccess: true, trialEndsAt: true, isDemo: true },
      }),
      db.organizationBilling.findUnique({ where: { organizationId } }),
      db.integrationConnection.count({ where: { organizationId } }),
    ]);
    if (!org || org.isDemo || integrations === 0) return { eligible: false };
    // Must have had a card trial (a Stripe subscription) that is no longer live.
    if (!billing?.stripeSubscriptionId) return { eligible: false };

    const trialOver = !!org.trialEndsAt && org.trialEndsAt.getTime() - Date.now() < TRIAL_SAVE_WINDOW_MS;
    if (org.hasAccess && !trialOver) return { eligible: false };

    try {
      const sub = await this.stripeService
        .getClient()
        .subscriptions.retrieve(billing.stripeSubscriptionId);
      const live = sub.status === 'active' || sub.status === 'trialing' || sub.status === 'past_due';
      if (live) return { eligible: false };
      if (sub.metadata?.trialSaveOffer === 'used') return { eligible: false };
    } catch (err) {
      this.logger.warn(`trial-save check failed for ${organizationId}: ${(err as Error).message}`);
      return { eligible: false };
    }

    return { eligible: true, couponId };
  }

  async handleCheckoutSuccess(
    organizationId: string,
    sessionId: string,
  ): Promise<{ plan: string; trialing: boolean; trialEndsAt: string | null; onboardingCompleted: boolean }> {
    const stripe = this.stripeService.getClient();

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['subscription'],
    });

    const subscription = session.subscription;
    if (!subscription || typeof subscription === 'string') {
      throw new BadRequestException('Subscription not found in session.');
    }

    const stripeCustomerId =
      typeof session.customer === 'string'
        ? session.customer
        : session.customer?.id ?? '';

    // Verify ownership
    const existingBilling = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    if (existingBilling) {
      if (existingBilling.stripeCustomerId !== stripeCustomerId) {
        throw new ForbiddenException('Checkout session does not belong to this organization.');
      }
    } else {
      const customer = await stripe.customers.retrieve(stripeCustomerId);
      if (customer.deleted || customer.metadata?.organizationId !== organizationId) {
        throw new ForbiddenException('Checkout session does not belong to this organization.');
      }
    }

    // Determine plan from session metadata or price ID
    const priceId = subscription.items.data[0]?.price.id;
    const plan = this.resolvePlanFromMetadataOrPrice(
      session.metadata?.plan ?? subscription.metadata?.plan,
      priceId,
    );

    // Determine trial end date if subscription is in trial
    const trialEnd = subscription.trial_end
      ? new Date(subscription.trial_end * 1000)
      : null;
    const isActive = subscription.status === 'active' || subscription.status === 'trialing';

    // Update organization plan and grant access. Stripe owns the trial
    // window: mirror trial_end verbatim (null for a sub without a trial), the
    // same rule as the webhook, so the app-side countdown stops for payers.
    await db.organization.update({
      where: { id: organizationId },
      data: {
        plan,
        ...(isActive && { hasAccess: true, hasComplianceAccess: true }),
        trialEndsAt: trialEnd,
      },
    });

    // Ensure billing record exists and mark card as collected (Checkout
    // always collects a card, also for a €0-today trial).
    await db.organizationBilling.upsert({
      where: { organizationId },
      create: {
        organizationId,
        stripeCustomerId,
        stripeSubscriptionId: subscription.id,
        cardCollected: true,
      },
      update: { stripeCustomerId, stripeSubscriptionId: subscription.id, cardCollected: true },
    });

    // Google Ads `trial_start` moved here from signup: a trial now starts
    // only once a card is on file. Idempotent on the org id (P2002 silent),
    // so legacy orgs that logged it at signup record nothing extra.
    if (subscription.status === 'trialing') {
      await recordAdsConversionForOrg({
        organizationId,
        eventName: 'trial_start',
        sourceId: organizationId,
        valueCents: 10_000,
      });
    }

    this.logger.log(`Organization ${organizationId} upgraded to ${plan}`);

    // Send plan upgrade email (non-blocking)
    this.sendUpgradeEmailForOrg(organizationId, plan).catch((err) => {
      this.logger.error(`Failed to send upgrade email for org ${organizationId}:`, err);
    });

    const after = await db.organization.findUnique({
      where: { id: organizationId },
      select: { onboardingCompleted: true },
    });
    return {
      plan,
      trialing: subscription.status === 'trialing',
      trialEndsAt: trialEnd ? trialEnd.toISOString() : null,
      onboardingCompleted: after?.onboardingCompleted ?? false,
    };
  }

  async createBillingPortal(
    organizationId: string,
    requestedReturnUrl: string,
    flow?: 'cancel',
  ): Promise<{ url: string }> {
    this.validateRedirectUrl(requestedReturnUrl);
    // ?billing=return tells the app to refresh the trial banner on landing;
    // it must not depend on a customer.subscription.updated webhook.
    const returnUrl = withBillingReturnParam(requestedReturnUrl);

    const stripe = this.stripeService.getClient();

    const billing = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    if (!billing) {
      throw new NotFoundException('No billing record found for this organization.');
    }

    // When flow=cancel, deep-link to the cancellation step of the Stripe
    // Customer Portal. Requires an active subscription to point at; if
    // there is no subscription on file we fall back to the generic portal.
    let flowData: Stripe.BillingPortal.SessionCreateParams.FlowData | undefined;
    if (flow === 'cancel' && billing.stripeSubscriptionId) {
      flowData = {
        type: 'subscription_cancel',
        subscription_cancel: { subscription: billing.stripeSubscriptionId },
        after_completion: {
          type: 'redirect',
          redirect: { return_url: returnUrl },
        },
      };
    }

    const portalSession = await createMatproofPortalSession(stripe, {
      customer: billing.stripeCustomerId,
      return_url: returnUrl,
      ...(flowData ? { flow_data: flowData } : {}),
    });

    return { url: portalSession.url };
  }

  /**
   * Schedule a graceful 30-day account closure. Sets closure markers on the
   * org and returns a Stripe billing-portal URL that the user is redirected
   * to so they can finalise cancellation in Stripe's own UI.
   *
   * Stripe Customer Portal is configured (in the Stripe dashboard) to cancel
   * at-period-end, so the customer keeps access through the period they
   * already paid for. The webhook handler in stripe-webhook.controller.ts
   * already downgrades plan->free + hasAccess->false on
   * customer.subscription.deleted, which fires when the period rolls over.
   *
   * Owner-only. Closure is the destructive direction; clearing it
   * (cancelAccountClosure) requires the same owner role.
   */
  private static readonly GRACE_PERIOD_DAYS = 30;

  async requestAccountClosure(
    organizationId: string,
    userId: string,
    returnUrl: string,
  ): Promise<{ url: string; scheduledFor: Date }> {
    this.validateRedirectUrl(returnUrl);

    const member = await db.member.findFirst({
      where: { organizationId, userId, role: { contains: 'owner' } },
      select: { id: true },
    });
    if (!member) {
      throw new ForbiddenException(
        'Only organization owners can close the account.',
      );
    }

    const billing = await db.organizationBilling.findUnique({
      where: { organizationId },
    });
    if (!billing) {
      throw new NotFoundException('No billing record found for this organization.');
    }

    const scheduledFor = new Date(
      Date.now() + PlanBillingService.GRACE_PERIOD_DAYS * 24 * 60 * 60 * 1000,
    );

    await db.organization.update({
      where: { id: organizationId },
      data: {
        closureRequestedAt: new Date(),
        closureScheduledFor: scheduledFor,
        closureRequestedByUserId: userId,
      },
    });

    this.logger.warn('[account-closure] requested', {
      organizationId,
      requestedByUserId: userId,
      scheduledFor: scheduledFor.toISOString(),
      stripeCustomerId: billing.stripeCustomerId,
      stripeSubscriptionId: billing.stripeSubscriptionId,
    });

    const stripe = this.stripeService.getClient();
    const portalSession = await createMatproofPortalSession(stripe, {
      customer: billing.stripeCustomerId,
      return_url: withBillingReturnParam(returnUrl),
    });

    return { url: portalSession.url, scheduledFor };
  }

  /**
   * Owner clicked "Keep my account" during the grace window. Clears the
   * closure markers. Does NOT reactivate the Stripe subscription — that's
   * the user's choice via the normal upgrade flow.
   */
  async cancelAccountClosure(
    organizationId: string,
    userId: string,
  ): Promise<{ success: true }> {
    const member = await db.member.findFirst({
      where: { organizationId, userId, role: { contains: 'owner' } },
      select: { id: true },
    });
    if (!member) {
      throw new ForbiddenException(
        'Only organization owners can cancel a scheduled closure.',
      );
    }

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { closureRequestedAt: true },
    });
    if (!org?.closureRequestedAt) {
      throw new BadRequestException('No closure is scheduled for this organization.');
    }

    await db.organization.update({
      where: { id: organizationId },
      data: {
        closureRequestedAt: null,
        closureScheduledFor: null,
        closureRequestedByUserId: null,
      },
    });

    this.logger.warn('[account-closure] cancelled', {
      organizationId,
      cancelledByUserId: userId,
    });

    return { success: true };
  }

  async getClosureStatus(organizationId: string) {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        closureRequestedAt: true,
        closureScheduledFor: true,
        closureRequestedByUserId: true,
      },
    });
    return org ?? null;
  }

  async getPlanStatus(organizationId: string) {
    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: {
        plan: true,
        _count: {
          select: {
            frameworkInstances: true,
            members: { where: { deactivated: false } },
            integrationConnections: true,
          },
        },
      },
    });

    if (!org) {
      throw new NotFoundException('Organization not found.');
    }

    const plan = org.plan || 'free';
    const limits = PLAN_LIMITS[plan] ?? PLAN_LIMITS.free;

    return {
      plan,
      usage: {
        framework: org._count.frameworkInstances,
        member: org._count.members,
        integration: org._count.integrationConnections,
      },
      limits: {
        framework: limits.framework === Infinity ? null : limits.framework,
        member: limits.member === Infinity ? null : limits.member,
        integration: limits.integration === Infinity ? null : limits.integration,
      },
    };
  }

  async createSetupCheckout(
    organizationId: string,
    successUrl: string,
    cancelUrl: string,
  ): Promise<{ url: string }> {
    this.validateRedirectUrl(successUrl);
    this.validateRedirectUrl(cancelUrl);

    const stripe = this.stripeService.getClient();

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });

    let customerId: string;
    const existingBilling = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    if (existingBilling) {
      customerId = existingBilling.stripeCustomerId;
    } else {
      const customer = await stripe.customers.create({
        name: org?.name ?? undefined,
        metadata: { organizationId },
      });
      customerId = customer.id;

      await db.organizationBilling.create({
        data: { organizationId, stripeCustomerId: customerId },
      });
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'setup',
      customer: customerId,
      payment_method_types: ['card'],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { organizationId },
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
    });

    if (!session.url) {
      throw new BadRequestException('Failed to create Stripe setup session URL.');
    }

    return { url: session.url };
  }

  async handleSetupSuccess(
    organizationId: string,
    sessionId: string,
  ): Promise<void> {
    const stripe = this.stripeService.getClient();

    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ['setup_intent'],
    });

    const setupIntent = session.setup_intent;
    if (!setupIntent || typeof setupIntent === 'string') {
      throw new BadRequestException('Setup intent not found in session.');
    }

    const stripeCustomerId =
      typeof session.customer === 'string'
        ? session.customer
        : session.customer?.id ?? '';

    // Verify ownership
    const existingBilling = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    if (existingBilling) {
      if (existingBilling.stripeCustomerId !== stripeCustomerId) {
        throw new ForbiddenException('Checkout session does not belong to this organization.');
      }
    } else {
      const customer = await stripe.customers.retrieve(stripeCustomerId);
      if (customer.deleted || customer.metadata?.organizationId !== organizationId) {
        throw new ForbiddenException('Checkout session does not belong to this organization.');
      }
    }

    // Get the payment method from the setup intent
    const paymentMethodId =
      typeof setupIntent.payment_method === 'string'
        ? setupIntent.payment_method
        : setupIntent.payment_method?.id;

    if (paymentMethodId) {
      // Set as default payment method for future invoices
      await stripe.customers.update(stripeCustomerId, {
        invoice_settings: { default_payment_method: paymentMethodId },
      });
    }

    // Mark card as collected
    await db.organizationBilling.upsert({
      where: { organizationId },
      create: { organizationId, stripeCustomerId, cardCollected: true },
      update: { stripeCustomerId, cardCollected: true },
    });

    this.logger.log(`Organization ${organizationId} payment method collected`);
  }

  async getCardStatus(organizationId: string): Promise<{ cardCollected: boolean }> {
    const billing = await db.organizationBilling.findUnique({
      where: { organizationId },
    });

    return { cardCollected: billing?.cardCollected ?? false };
  }

  /**
   * Sends a plan upgrade email to the org owner.
   */
  private async sendUpgradeEmailForOrg(
    organizationId: string,
    plan: string,
  ): Promise<void> {
    const PLAN_FEATURES: Record<string, string[]> = {
      starter: [
        '1 compliance framework',
        'Up to 10 team members',
        '10 integrations',
        'Basic evidence automation',
        'Policy templates library',
        'Email support',
      ],
      professional: [
        'Up to 3 frameworks',
        'Up to 50 team members',
        '100 integrations',
        'Advanced evidence automation',
        'AI policy generator',
        'Vendor risk management',
        'Trust center',
        'Priority support',
      ],
      enterprise: [
        'Unlimited frameworks',
        'Unlimited team members',
        'Unlimited integrations + API',
        'Enterprise evidence automation',
        'AI policy generator',
        'Advanced vendor risk & TPRM',
        'Custom trust center',
        'Dedicated success manager',
        'SSO / SAML',
      ],
    };

    // Find the org owner
    const owner = await db.member.findFirst({
      where: { organizationId, role: { contains: 'owner' } },
      include: { user: { select: { name: true, email: true } } },
    });

    if (!owner?.user?.email) return;

    const org = await db.organization.findUnique({
      where: { id: organizationId },
      select: { locale: true },
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'https://app.matproof.com';

    await sendPlanUpgradeEmail({
      name: owner.user.name || owner.user.email.split('@')[0],
      email: owner.user.email,
      plan: plan as 'starter' | 'professional' | 'enterprise',
      features: PLAN_FEATURES[plan] || [],
      dashboardUrl: `${appUrl}/${organizationId}`,
      locale: (org?.locale === 'de' ? 'de' : 'en') as 'en' | 'de',
    });
  }

  /**
   * Resolves a CustomerPlan enum value from session metadata or a Stripe price ID.
   */
  private resolvePlanFromMetadataOrPrice(
    metadataPlan?: string | null,
    priceId?: string,
  ): 'starter' | 'professional' | 'enterprise' {
    if (metadataPlan === 'starter' || metadataPlan === 'professional' || metadataPlan === 'enterprise') {
      return metadataPlan;
    }
    return resolveCompliancePlan(priceId);
  }
}
