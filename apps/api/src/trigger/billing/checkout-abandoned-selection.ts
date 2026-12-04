import { resolveCheckoutTrial } from '../../plan-billing/plan-prices';

/**
 * Pure selection logic for the `checkout-abandoned` task. No database or
 * network access here, so it can be unit-tested directly.
 *
 * Since the card checkout went live (28.10.2026), 4 of 7 new signups opened
 * Stripe Checkout and never finished it. Nothing followed up. These two
 * mails bring them back to /upgrade/{orgId}:
 *
 *   mail 1  2 h to 24 h after checkoutStartedAt
 *   mail 2  48 h to 7 days after checkoutStartedAt
 *
 * Mail 1 stops at 24 h so that mail 2 always comes at least a day later.
 * An org first seen after 24 h (task down, or the first deploy) gets only
 * mail 2, which reads on its own. At most two mails per org, recorded in
 * Organization.trialRemindersSent as "checkout-1" / "checkout-2" (the same
 * JSON array the trial reminders use; their keys are numbers and "card-N",
 * so nothing collides and no migration is needed).
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const CHECKOUT_MAIL_1_MIN_AGE_MS = 2 * HOUR;
export const CHECKOUT_MAIL_1_MAX_AGE_MS = DAY;
export const CHECKOUT_MAIL_2_MIN_AGE_MS = 2 * DAY;
export const CHECKOUT_MAX_AGE_MS = 7 * DAY;

export type CheckoutMail = 1 | 2;

export const checkoutMailKey = (mail: CheckoutMail) => `checkout-${mail}`;

export interface AbandonedCheckoutSnapshot {
  isDemo: boolean;
  hasAccess: boolean;
  checkoutStartedAt: Date | null;
  trialEndsAt: Date | null;
  hasStripeSubscription: boolean;
  /** Parsed Organization.trialRemindersSent. */
  alreadySent: ReadonlyArray<number | string>;
}

/** Which mail this org should get in this run, or null. */
export function checkoutMailToSend(
  org: AbandonedCheckoutSnapshot,
  now: Date,
): CheckoutMail | null {
  if (
    org.isDemo ||
    org.hasAccess ||
    org.hasStripeSubscription ||
    !org.checkoutStartedAt
  )
    return null;

  const age = now.getTime() - org.checkoutStartedAt.getTime();
  if (age < CHECKOUT_MAIL_1_MIN_AGE_MS || age >= CHECKOUT_MAX_AGE_MS)
    return null;

  // Both mails promise "€0 today". Only true when the checkout would still
  // start a trial; an org whose trial is used up is a win-back case instead.
  const trial = resolveCheckoutTrial({
    now,
    trialEndsAt: org.trialEndsAt,
    hasAccess: org.hasAccess,
    hadSubscription: org.hasStripeSubscription,
  });
  if (trial.kind === 'none') return null;

  if (org.alreadySent.includes(checkoutMailKey(2))) return null;
  if (age >= CHECKOUT_MAIL_2_MIN_AGE_MS) return 2;
  if (
    age < CHECKOUT_MAIL_1_MAX_AGE_MS &&
    !org.alreadySent.includes(checkoutMailKey(1))
  )
    return 1;
  return null;
}

/** Member.role is a comma-separated list ("owner,employee"). */
export function isOwnerRole(role: string | null | undefined): boolean {
  if (!role) return false;
  return role
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .includes('owner');
}

/** Bounds for the database query, so the task reads only possible candidates. */
export function checkoutCandidateWindow(now: Date): {
  startedAfter: Date;
  startedBefore: Date;
} {
  return {
    startedAfter: new Date(now.getTime() - CHECKOUT_MAX_AGE_MS),
    startedBefore: new Date(now.getTime() - CHECKOUT_MAIL_1_MIN_AGE_MS),
  };
}
