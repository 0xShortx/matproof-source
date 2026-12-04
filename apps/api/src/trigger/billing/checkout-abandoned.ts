import { db } from '@matproof/db';
import { checkoutAbandonedLocale } from '@matproof/email/emails/checkout-abandoned';
import { isUserUnsubscribed } from '@matproof/email/lib/check-unsubscribe';
import { sendCheckoutAbandonedEmail } from '@matproof/email/lib/checkout-abandoned';
import { AbortTaskRunError, logger, schedules } from '@trigger.dev/sdk';
import { EMAIL_ENV, preflightError } from '../env-preflight';
import {
  checkoutCandidateWindow,
  checkoutMailKey,
  checkoutMailToSend,
  isOwnerRole,
} from './checkout-abandoned-selection';

/**
 * Follow up signups who opened Stripe Checkout and did not finish it.
 * Rules live in ./checkout-abandoned-selection.ts (unit-tested).
 *
 * Every 30 minutes: non-demo orgs without access and without a Stripe
 * subscription whose checkoutStartedAt is 2 h to 7 days old. Mail 1 in the
 * first 24 h, mail 2 from 48 h. Sent to the org owner(s), skipping anyone who
 * unsubscribed. The mail is recorded in Organization.trialRemindersSent
 * BEFORE sending: if the send then fails, that person misses one mail; the
 * other order risks a duplicate on a retry or an overlapping run.
 */

const APP_BASE_URL = () =>
  (
    process.env.APP_URL ||
    process.env.APP_BASE_URL ||
    'https://app.matproof.com'
  ).replace(/\/$/, '');

function parseSent(raw: unknown): Array<number | string> {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (v): v is number | string => typeof v === 'number' || typeof v === 'string',
  );
}

export const checkoutAbandoned = schedules.task({
  id: 'checkout-abandoned',
  cron: '*/30 * * * *',
  maxDuration: 1000 * 60 * 10,
  run: async (payload) => {
    // The mail key is written BEFORE the send. Without a working sender every
    // send fails and the key would still be burned, so stop before the loop.
    const envError = preflightError('checkout-abandoned', EMAIL_ENV);
    if (envError) {
      logger.error(envError);
      throw new AbortTaskRunError(envError);
    }

    const now = payload.timestamp ? new Date(payload.timestamp) : new Date();
    const w = checkoutCandidateWindow(now);

    const orgs = await db.organization.findMany({
      where: {
        isDemo: false,
        hasAccess: false,
        checkoutStartedAt: { gte: w.startedAfter, lte: w.startedBefore },
        OR: [
          { billing: { is: null } },
          { billing: { is: { stripeSubscriptionId: null } } },
        ],
      },
      select: {
        id: true,
        name: true,
        locale: true,
        isDemo: true,
        hasAccess: true,
        checkoutStartedAt: true,
        trialEndsAt: true,
        trialRemindersSent: true,
        billing: { select: { stripeSubscriptionId: true } },
        members: {
          where: { role: { contains: 'owner' }, deactivated: false },
          select: { role: true, user: { select: { email: true, name: true } } },
          take: 10,
        },
      },
      take: 200,
    });

    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const org of orgs) {
      const already = parseSent(org.trialRemindersSent);
      const mail = checkoutMailToSend(
        {
          isDemo: org.isDemo,
          hasAccess: org.hasAccess,
          checkoutStartedAt: org.checkoutStartedAt,
          trialEndsAt: org.trialEndsAt,
          hasStripeSubscription: !!org.billing?.stripeSubscriptionId,
          alreadySent: already,
        },
        now,
      );
      if (mail === null) {
        skipped += 1;
        continue;
      }

      // `contains` also matches "co-owner"-like tokens; confirm the split list.
      const owners = org.members
        .filter((m) => isOwnerRole(m.role))
        .map((m) => m.user)
        .filter((u): u is { email: string; name: string | null } => !!u?.email);
      if (owners.length === 0) {
        logger.warn(`Checkout follow-up: org ${org.id} has no owner to email`);
        skipped += 1;
        continue;
      }

      // Re-read right before the write: the org may have paid since the select,
      // and the trial-reminder task shares trialRemindersSent (no stale overwrite).
      const fresh = await db.organization.findUnique({
        where: { id: org.id },
        select: {
          hasAccess: true,
          trialRemindersSent: true,
          billing: { select: { stripeSubscriptionId: true } },
        },
      });
      const freshSent = parseSent(fresh?.trialRemindersSent ?? null);
      if (
        !fresh ||
        fresh.hasAccess ||
        fresh.billing?.stripeSubscriptionId ||
        freshSent.includes(checkoutMailKey(mail))
      ) {
        skipped += 1;
        continue;
      }
      await db.organization.update({
        where: { id: org.id },
        data: { trialRemindersSent: [...freshSent, checkoutMailKey(mail)] },
      });

      const locale = checkoutAbandonedLocale(org.locale);
      const upgradeUrl = `${APP_BASE_URL()}/${locale}/upgrade/${org.id}`;

      let orgSent = 0;
      let orgFailed = 0;
      for (const owner of owners) {
        if (await isUserUnsubscribed(db, owner.email)) {
          skipped += 1;
          continue;
        }
        const ok = await sendCheckoutAbandonedEmail({
          email: owner.email,
          mail,
          name: owner.name?.split(' ')[0] ?? '',
          organizationName: org.name,
          upgradeUrl,
          locale,
        });
        if (ok) {
          sent += 1;
          orgSent += 1;
        } else {
          orgFailed += 1;
          logger.error(`Checkout follow-up mail ${mail} failed for org ${org.id}`);
        }
      }

      // Nothing reached anyone: give the slot back so the next run retries,
      // instead of marking a mail as sent that never went out.
      if (orgSent === 0 && orgFailed > 0) {
        failed += 1;
        await db.organization.update({
          where: { id: org.id },
          data: { trialRemindersSent: freshSent },
        });
      }
    }

    logger.info(
      `Checkout follow-up: ${sent} sent, ${skipped} skipped, ${failed} failed, ${orgs.length} considered`,
    );
    if (failed > 0) {
      throw new Error(`Checkout follow-up: ${failed} org(s) failed to send; slots released for retry.`);
    }
    return { sent, skipped, failed, considered: orgs.length };
  },
});
