import { isUserUnsubscribed } from '@matproof/email/lib/check-unsubscribe';
import { db } from '@matproof/db';
import { stoppedSignupLocale, type StoppedSignupLocale } from '@matproof/email/emails/stopped-signup-nudge';
import { sendStoppedSignupNudgeEmail } from '@matproof/email/lib/stopped-signup-nudge';
import { logger, schedules } from '@trigger.dev/sdk';

/**
 * One note to people who entered their email on matproof.com to start a
 * trial and then stopped.
 *
 * The landing page posts every trial email to /v1/leads (metadata.basis =
 * "legitimate_interest_trial_signup") before redirecting to the app. Until
 * now nothing read those rows: someone who closed the magic-link tab, or
 * stopped at the card step, never heard from us again.
 *
 * Rules (pure helpers below, unit-tested):
 *  - only leads created after NUDGE_START, so the first deploy mails nobody
 *    from before the launch;
 *  - 24 to 72 hours after the lead was captured;
 *  - status 'new' (not unsubscribed, not handled by hand) and never nudged;
 *  - skip anyone who made it: a user with that email in a non-demo org that
 *    has access or a Stripe subscription;
 *  - user exists but no such org: they stopped at the plan/card step, so the
 *    mail links to the plan page instead of the sign-in;
 *  - skip a user whose org already opened Stripe Checkout: the
 *    checkout-abandoned task follows those up (2 h and 48 h), and a third
 *    mail from here would repeat it.
 */

export const TRIAL_LEAD_BASIS = 'legitimate_interest_trial_signup';
export const NUDGE_START = new Date('2026-10-29T00:00:00Z');
export const NUDGE_MIN_AGE_MS = 24 * 60 * 60 * 1000;
export const NUDGE_MAX_AGE_MS = 72 * 60 * 60 * 1000;

const APP_BASE_URL = () =>
  (process.env.APP_URL || process.env.APP_BASE_URL || 'https://app.matproof.com').replace(/\/$/, '');
const DEMO_URL = 'https://matproof.com/demo';

export interface LeadSnapshot {
  createdAt: Date;
  status: string;
  metadata: unknown;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

/** True when this lead is due for the one-time nudge right now. */
export function isNudgeCandidate(lead: LeadSnapshot, now: number = Date.now()): boolean {
  const meta = asRecord(lead.metadata);
  if (meta.basis !== TRIAL_LEAD_BASIS) return false;
  if (lead.status !== 'new') return false;
  if (meta.nudgeSentAt) return false;
  const created = lead.createdAt.getTime();
  if (created < NUDGE_START.getTime()) return false;
  const age = now - created;
  return age >= NUDGE_MIN_AGE_MS && age <= NUDGE_MAX_AGE_MS;
}

export interface UserOrgSnapshot {
  orgId: string;
  isDemo: boolean;
  hasAccess: boolean;
  stripeSubscriptionId: string | null;
  checkoutStartedAt?: Date | null;
}

export type NudgeDecision =
  | { send: false; reason: 'converted' }
  | { send: false; reason: 'checkout-followup' }
  | { send: true; variant: 'no-account' }
  | { send: true; variant: 'no-card'; orgId: string | null };

/**
 * Decide what to send, given the user's org memberships (null = no user).
 * Converted = any non-demo org with access or a Stripe subscription.
 */
export function decideNudge(orgs: UserOrgSnapshot[] | null): NudgeDecision {
  if (orgs === null) return { send: true, variant: 'no-account' };
  const real = orgs.filter((o) => !o.isDemo);
  if (real.some((o) => o.hasAccess || !!o.stripeSubscriptionId)) return { send: false, reason: 'converted' };
  if (real.some((o) => !!o.checkoutStartedAt)) return { send: false, reason: 'checkout-followup' };
  return { send: true, variant: 'no-card', orgId: real[0]?.orgId ?? null };
}

export function continueUrlFor(
  decision: Exclude<NudgeDecision, { send: false }>,
  email: string,
  locale: StoppedSignupLocale = 'en',
): string {
  const base = APP_BASE_URL();
  if (decision.variant === 'no-account') {
    const path = locale === 'en' ? '/auth' : `/${locale}/auth`;
    return `${base}${path}?product=compliance&email=${encodeURIComponent(email)}&utm_source=nudge&utm_medium=email`;
  }
  return decision.orgId ? `${base}/${locale}/upgrade/${decision.orgId}` : base;
}

export function demoUrlFor(locale: StoppedSignupLocale): string {
  return locale === 'en' ? DEMO_URL : `https://matproof.com/${locale}/demo`;
}

export const stoppedSignupNudge = schedules.task({
  id: 'stopped-signup-nudge',
  cron: '25 * * * *', // every hour at :25
  maxDuration: 1000 * 60 * 10,
  run: async (payload) => {
    const now = payload.timestamp ? new Date(payload.timestamp).getTime() : Date.now();
    const leads = await db.lead.findMany({
      where: {
        status: 'new',
        createdAt: {
          gte: new Date(Math.max(NUDGE_START.getTime(), now - NUDGE_MAX_AGE_MS)),
          lte: new Date(now - NUDGE_MIN_AGE_MS),
        },
      },
      select: { id: true, email: true, status: true, createdAt: true, metadata: true },
      take: 200,
    });

    let sent = 0;
    let skipped = 0;
    for (const lead of leads) {
      if (!isNudgeCandidate(lead, now)) {
        skipped += 1;
        continue;
      }
      const email = lead.email.toLowerCase();
      const user = await db.user.findUnique({
        where: { email },
        select: {
          members: {
            // Only orgs this person owns: the mail links to that org's upgrade page.
            where: { role: { contains: 'owner' }, deactivated: false },
            select: {
              organization: {
                select: {
                  id: true,
                  isDemo: true,
                  hasAccess: true,
                  checkoutStartedAt: true,
                  billing: { select: { stripeSubscriptionId: true } },
                },
              },
            },
          },
        },
      });
      const orgs = user
        ? user.members.map((m) => ({
            orgId: m.organization.id,
            isDemo: m.organization.isDemo,
            hasAccess: m.organization.hasAccess,
            stripeSubscriptionId: m.organization.billing?.stripeSubscriptionId ?? null,
            checkoutStartedAt: m.organization.checkoutStartedAt,
          }))
        : null;
      const decision = decideNudge(orgs);
      const meta = asRecord(lead.metadata);

      if (!decision.send && decision.reason === 'checkout-followup') {
        // Left as 'new': the lead did not convert, it is just handled elsewhere.
        skipped += 1;
        continue;
      }
      if (!decision.send) {
        await db.lead.update({ where: { id: lead.id }, data: { status: 'converted' } });
        skipped += 1;
        continue;
      }

      if (await isUserUnsubscribed(db, email)) {
        await db.lead.update({
          where: { id: lead.id },
          data: { metadata: { ...meta, nudgeSkipped: 'unsubscribed' } },
        });
        skipped += 1;
        continue;
      }

      // Mark first, send second. If the send then fails, this lead gets no
      // mail at all; the other order risks a second mail on every retry or
      // overlapping run. One missed note is cheaper than a duplicate.
      await db.lead.update({
        where: { id: lead.id },
        data: { metadata: { ...meta, nudgeSentAt: new Date(now).toISOString(), nudgeVariant: decision.variant } },
      });
      const locale = stoppedSignupLocale(meta.locale);
      const ok = await sendStoppedSignupNudgeEmail({
        email,
        variant: decision.variant,
        locale,
        continueUrl: continueUrlFor(decision, email, locale),
        demoUrl: demoUrlFor(locale),
      });
      if (ok) sent += 1;
      else logger.error(`Stopped-signup nudge failed for lead ${lead.id}`);
    }

    logger.info(`Stopped-signup nudge: ${sent} sent, ${skipped} skipped, ${leads.length} considered`);
    return { sent, skipped, considered: leads.length };
  },
});
