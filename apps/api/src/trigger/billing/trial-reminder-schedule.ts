import { db } from '@matproof/db';
import { sendCardTrialReminderEmail, sendTrialReminderEmail } from '@matproof/email';
import { AbortTaskRunError, logger, schedules } from '@trigger.dev/sdk';
import { EMAIL_ENV, preflightError } from '../env-preflight';
import Stripe from 'stripe';

/**
 * Tell people their trial is ending.
 *
 * sendTrialReminderEmail has existed, fully written and exported, with nothing
 * calling it — and nothing anywhere read trialEndsAt on a schedule. Trials
 * expired in silence: the customer hit the upgrade wall with no warning and no
 * follow-up, so a conversion was lost to silence rather than to price.
 *
 * Two kinds of trial:
 *
 *  - Legacy no-card app trial: reminders at 7, 3 and 1 day left and once on
 *    the day it ends (unchanged).
 *  - Card-upfront trial (Stripe subscription `trialing`, plan 2026-10-28
 *    Decisions §3): reminders 3 days and 1 day before the first charge, with
 *    the amount, the date and a 1-click cancel link. The checkout page
 *    promises these emails, so they must go out.
 *
 * Each milestone is sent at most once, recorded in
 * Organization.trialRemindersSent (legacy: numbers, card: "card-3"/"card-1"),
 * so a re-run or a retry cannot mail the same person twice.
 */

/**
 * True when a Member.role string grants owner or admin.
 *
 * The column holds a comma-separated list — "owner", "owner,employee",
 * "employee,contractor,admin" — so equality misses most of them.
 */
export function hasOwnerOrAdmin(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .some((r) => r === 'owner' || r === 'admin');
}

/** Days remaining that earn an email. 0 means the trial ends today. */
/**
 * Reminders only go to orgs created after the self-serve launch. Older
 * trials (and hand-managed card trials for legacy customers) are followed up
 * personally; before this change the no-billing-row filter reached nobody,
 * so widening it must not start mailing them on the first deploy.
 */
export const REMINDERS_START = new Date('2026-10-28T00:00:00Z');

export const REMINDER_DAYS = [7, 3, 1, 0] as const;

/** Days before the first charge that earn a card-trial email. */
export const CARD_REMINDER_DAYS = [3, 1] as const;

export const cardReminderKey = (days: number) => `card-${days}`;

/** Parse the stored JSON (array of numbers / strings, or null) safely. */
export function parseRemindersSent(raw: unknown): Array<number | string> {
  if (!Array.isArray(raw)) return [];
  return raw.filter((v): v is number | string => typeof v === 'number' || typeof v === 'string');
}

/**
 * Card-trial milestone for today's run, or null. Same shape as
 * milestoneToSend but with its own keys so a legacy reminder already sent
 * (e.g. 3 days, number 3) never blocks the card-trial one ("card-3").
 */
export function cardMilestoneToSend(params: {
  trialEndsAt: Date | null;
  alreadySent: Array<number | string>;
  now?: number;
}): number | null {
  const { trialEndsAt, alreadySent } = params;
  if (!trialEndsAt) return null;
  const left = daysUntil(trialEndsAt, params.now);
  const milestone = CARD_REMINDER_DAYS.find((d) => left === d);
  if (milestone === undefined) return null;
  if (alreadySent.includes(cardReminderKey(milestone))) return null;
  return milestone;
}

export function daysUntil(date: Date, now: number = Date.now()): number {
  return Math.floor((date.getTime() - now) / (24 * 60 * 60 * 1000));
}

/**
 * Which milestone, if any, today's run should email for this organisation.
 * Returns null when there is nothing to send: not a milestone day, already
 * sent, or the trial has already ended.
 */
export function milestoneToSend(params: {
  trialEndsAt: Date | null;
  alreadySent: Array<number | string>;
  now?: number;
}): number | null {
  const { trialEndsAt, alreadySent } = params;
  if (!trialEndsAt) return null;

  const left = daysUntil(trialEndsAt, params.now);
  const milestone = REMINDER_DAYS.find((d) => left === d);
  if (milestone === undefined) return null;
  if (alreadySent.includes(milestone)) return null;
  return milestone;
}

export const trialReminderSchedule = schedules.task({
  id: 'trial-reminder-schedule',
  // 09:00 UTC: late enough to be morning across the EU, early enough to act on.
  cron: '0 9 * * *',
  maxDuration: 1000 * 60 * 15,
  run: async () => {
    // A milestone is recorded even when its sends fail, so a missing sender
    // would burn it. Stop before the loop instead.
    const envError = preflightError('trial-reminder-schedule', EMAIL_ENV);
    if (envError) {
      logger.error(envError);
      throw new AbortTaskRunError(envError);
    }

    const horizon = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000);

    const orgs = await db.organization.findMany({
      where: {
        hasAccess: true,
        isDemo: false,
        trialEndsAt: { not: null, lte: horizon },
        createdAt: { gte: REMINDERS_START },
        // Somebody who already paid does not need chasing. A no-card trial
        // org usually has NO billing row at all, so match that too (the old
        // `is: { cardCollected: false }` filter silently skipped them, which is
        // why trialRemindersSent stayed NULL everywhere).
        OR: [{ billing: { is: null } }, { billing: { is: { cardCollected: false } } }],
      },
      select: {
        id: true,
        name: true,
        plan: true,
        trialEndsAt: true,
        trialRemindersSent: true,
        // Member.role is a COMMA-SEPARATED list: "owner", but also
        // "owner,employee" and "employee,contractor,admin". An `in` match finds
        // 22 of the 42 members who are actually owners or admins, so filtering
        // that way would silently skip most organisations.
        members: {
          where: {
            OR: [{ role: { contains: 'owner' } }, { role: { contains: 'admin' } }],
          },
          select: { role: true, user: { select: { email: true, name: true } } },
          take: 10,
        },
      },
    });

    logger.info(`Trial reminders: ${orgs.length} organisation(s) within the window`);

    let sent = 0;
    let skipped = 0;

    for (const org of orgs) {
      if (!org.trialEndsAt) continue;

      const already = parseRemindersSent(org.trialRemindersSent);
      const milestone = milestoneToSend({ trialEndsAt: org.trialEndsAt, alreadySent: already });

      // Not a milestone day, already sent, or the trial is over: nothing today.
      if (milestone === null) {
        skipped += 1;
        continue;
      }

      // `contains` also matches a role that merely has the word inside another
      // token, so confirm the split list really holds owner or admin.
      const recipients = org.members
        .filter((m) => hasOwnerOrAdmin(m.role))
        .map((m) => m.user)
        .filter((u): u is { email: string; name: string | null } => !!u?.email);

      if (recipients.length === 0) {
        logger.warn(`Organisation ${org.id} has no owner or admin to email`);
        skipped += 1;
        continue;
      }

      // Counts make the email concrete: "your 43 controls" beats "your trial".
      const [controlCount, taskCount, policyCount, frameworks] = await Promise.all([
        db.control.count({ where: { organizationId: org.id } }),
        db.task.count({ where: { organizationId: org.id } }),
        db.policy.count({ where: { organizationId: org.id } }),
        db.frameworkInstance.findMany({
          where: { organizationId: org.id },
          select: { framework: { select: { name: true } } },
          take: 5,
        }),
      ]);

      for (const person of recipients) {
        try {
          await sendTrialReminderEmail({
            name: person.name ?? org.name,
            email: person.email,
            daysLeft: milestone,
            plan: (org.plan ?? 'starter') as never,
            frameworkNames: frameworks
              .map((f) => f.framework?.name)
              .filter((n): n is string => !!n),
            controlCount,
            taskCount,
            policyCount,
            dashboardUrl: `${process.env.APP_BASE_URL ?? 'https://app.matproof.com'}/${org.id}`,
          });
          sent += 1;
        } catch (error) {
          // One bad address must not stop the rest of the run.
          logger.error(`Trial reminder failed for ${org.id}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      // Record the milestone even if some addresses bounced: retrying the whole
      // milestone would mail the people who did receive it a second time.
      await db.organization.update({
        where: { id: org.id },
        data: { trialRemindersSent: [...already, milestone] },
      });
    }

    const card = await sendCardTrialReminders();

    logger.info(`Trial reminders: ${sent} email(s) sent, ${skipped} organisation(s) skipped`);
    // The checkout page promises the card reminders: fail the run when they
    // could not even be checked, so it reaches Sentry.
    if (card.configError) throw new AbortTaskRunError(card.configError);
    return { sent, skipped, considered: orgs.length, card };
  },
});

// ---------------------------------------------------------------------------
// Card-upfront trials
// ---------------------------------------------------------------------------

const APP_BASE_URL = () => process.env.APP_BASE_URL ?? 'https://app.matproof.com';

/**
 * 1-click cancel link. A Stripe portal session URL expires within minutes,
 * so an email cannot carry one. Use the no-code portal login link when set
 * (STRIPE_CUSTOMER_PORTAL_LOGIN_URL, Stripe Dashboard → Settings → Billing →
 * Customer portal), else the app's billing page, which opens the portal.
 */
export function cardTrialManageUrl(organizationId: string, locale: string): string {
  const portal = process.env.STRIPE_CUSTOMER_PORTAL_LOGIN_URL?.trim();
  if (portal) return portal;
  return `${APP_BASE_URL()}/${locale}/${organizationId}/settings/billing`;
}

export function formatEuro(cents: number): string {
  return `€${(cents / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
}

async function sendCardTrialReminders(): Promise<{
  sent: number;
  skipped: number;
  considered: number;
  configError?: string;
}> {
  const horizon = new Date(Date.now() + 4 * 24 * 60 * 60 * 1000);

  const orgs = await db.organization.findMany({
    where: {
      hasAccess: true,
      isDemo: false,
      trialEndsAt: { not: null, gt: new Date(), lte: horizon },
      createdAt: { gte: REMINDERS_START },
      billing: { is: { cardCollected: true, stripeSubscriptionId: { not: null } } },
    },
    select: {
      id: true,
      name: true,
      plan: true,
      locale: true,
      trialEndsAt: true,
      trialRemindersSent: true,
      billing: { select: { stripeSubscriptionId: true } },
      members: {
        where: {
          OR: [{ role: { contains: 'owner' } }, { role: { contains: 'admin' } }],
        },
        select: { role: true, user: { select: { email: true, name: true } } },
        take: 10,
      },
    },
  });

  let sent = 0;
  let skipped = 0;
  if (orgs.length === 0) return { sent, skipped, considered: 0 };

  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    // The checkout page promises these emails. Make the gap loud.
    logger.error(
      `Card-trial reminders: STRIPE_SECRET_KEY is not set in this environment; ${orgs.length} org(s) not checked`,
    );
    return {
      sent,
      skipped: orgs.length,
      considered: orgs.length,
      configError: `Card-trial reminders: STRIPE_SECRET_KEY is not set; ${orgs.length} org(s) not checked`,
    };
  }
  const stripe = new Stripe(secretKey, { apiVersion: '2026-01-28.clover' });

  for (const org of orgs) {
    const already = parseRemindersSent(org.trialRemindersSent);
    const milestone = cardMilestoneToSend({ trialEndsAt: org.trialEndsAt, alreadySent: already });
    const subscriptionId = org.billing?.stripeSubscriptionId;
    if (milestone === null || !subscriptionId || !org.trialEndsAt) {
      skipped += 1;
      continue;
    }

    // Stripe is the truth: only a live trial that will really be charged.
    let amountCents: number;
    let interval: 'monthly' | 'yearly';
    try {
      const sub = await stripe.subscriptions.retrieve(subscriptionId);
      if (sub.status !== 'trialing' || sub.cancel_at_period_end || sub.cancel_at) {
        skipped += 1;
        continue;
      }
      const price = sub.items.data[0]?.price;
      interval = price?.recurring?.interval === 'year' ? 'yearly' : 'monthly';
      try {
        // Exact first invoice: discounts and tax included.
        const preview = await stripe.invoices.createPreview({ subscription: subscriptionId });
        amountCents = preview.amount_due;
      } catch {
        amountCents = (price?.unit_amount ?? 0) * (sub.items.data[0]?.quantity ?? 1);
      }
    } catch (error) {
      logger.error(`Card-trial reminder: Stripe lookup failed for ${org.id}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      skipped += 1;
      continue;
    }
    if (!amountCents) {
      // €0 first charge (e.g. 100% coupon): nothing to warn about.
      skipped += 1;
      continue;
    }

    const recipients = org.members
      .filter((m) => hasOwnerOrAdmin(m.role))
      .map((m) => m.user)
      .filter((u): u is { email: string; name: string | null } => !!u?.email);
    if (recipients.length === 0) {
      logger.warn(`Organisation ${org.id} has no owner or admin to email`);
      skipped += 1;
      continue;
    }

    const locale = org.locale === 'de' ? 'de' : 'en';
    const chargeDate = org.trialEndsAt.toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const planName = org.plan === 'professional' ? 'Professional' : org.plan === 'enterprise' ? 'Enterprise' : 'Starter';

    for (const person of recipients) {
      try {
        await sendCardTrialReminderEmail({
          email: person.email,
          name: person.name ?? org.name,
          daysLeft: milestone,
          planName,
          amount: formatEuro(amountCents),
          interval,
          chargeDate,
          manageUrl: cardTrialManageUrl(org.id, locale),
          dashboardUrl: `${APP_BASE_URL()}/${org.id}`,
          locale,
        });
        sent += 1;
      } catch (error) {
        logger.error(`Card-trial reminder failed for ${org.id}`, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    await db.organization.update({
      where: { id: org.id },
      data: { trialRemindersSent: [...already, cardReminderKey(milestone)] },
    });
  }

  logger.info(`Card-trial reminders: ${sent} email(s) sent, ${skipped} organisation(s) skipped`);
  return { sent, skipped, considered: orgs.length };
}
