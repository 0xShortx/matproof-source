import { db } from '@matproof/db';
import {
  sendConnectProviderEmail,
  sendFirstFixEmail,
  sendFirstQuestionnaireEmail,
  sendTrustPortalEmail,
  sendUsageSummaryEmail,
  sendWinBackEmail,
} from '@matproof/email/lib/behaviour-emails';
import { isUserUnsubscribed } from '@matproof/email/lib/check-unsubscribe';
import { Redis } from '@upstash/redis';
import { AbortTaskRunError, logger, schedules } from '@trigger.dev/sdk';
import { EMAIL_ENV, REDIS_ENV, preflightError } from '../env-preflight';
import {
  BEHAVIOUR_EMAIL_KEYS,
  type BehaviourEmailKey,
  candidateWindows,
  type OrgEmailSnapshot,
  providerForOrg,
  selectEmail,
  summarizeCheckRuns,
} from './onboarding-email-selection';

// Redis client for deduplication. Reuses the same Upstash instance as assistant chat.
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;

function dedupeKey(orgId: string, emailType: string): string {
  return `onboarding:email:${emailType}:${orgId}`;
}

async function sentKeys(orgId: string): Promise<Set<BehaviourEmailKey>> {
  const out = new Set<BehaviourEmailKey>();
  if (!redis) return out;
  const values = await redis.mget<(string | null)[]>(
    ...BEHAVIOUR_EMAIL_KEYS.map((k) => dedupeKey(orgId, k)),
  );
  BEHAVIOUR_EMAIL_KEYS.forEach((k, i) => {
    if (values[i] !== null && values[i] !== undefined) out.add(k);
  });
  return out;
}

async function markEmailSent(orgId: string, emailType: string): Promise<void> {
  if (!redis) return;
  await redis.set(dedupeKey(orgId, emailType), '1', { ex: NINETY_DAYS_SECONDS });
}

const APP_URL = (process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL || 'https://app.matproof.com').replace(
  /\/$/,
  '',
);

/**
 * Hourly task that sends behaviour-triggered onboarding emails.
 * Rules live in ./onboarding-email-selection.ts (unit-tested):
 *
 *   1h        nothing connected       "Your trust portal is ready to turn on"
 *             (trust portal already on: "2 minutes: connect <provider>")
 *   24h       nothing connected       "Answer your first security questionnaire in 5 minutes"
 *             (questionnaire already answered: "connect <provider>" again)
 *   day 3     checks fail, none fixed "<n> checks fail, here is the first one to fix"
 *   day 10    usage summary           "<org> after 10 days: Y checks pass, Z to fix"
 *   day 30/60 trial ended unpaid      win-back built from real usage
 *
 * Day-based emails only go out in the 09:00 UTC run. Demo orgs, paying orgs
 * and hand-provisioned orgs (no trialEndsAt) are never mailed.
 * Deduplication via Upstash Redis: each email at most once per org. Without
 * Redis or a Resend sender the run aborts and sends nothing (see env-preflight).
 */
export const onboardingEmailSchedule = schedules.task({
  id: 'onboarding-email-schedule',
  cron: '5 * * * *', // every hour at :05
  maxDuration: 1000 * 60 * 15,
  run: async (payload) => {
    const now = payload.timestamp ? new Date(payload.timestamp) : new Date();
    logger.info('Behaviour email schedule started', { scheduledAt: now.toISOString() });

    // Without Redis every hourly run would repeat the mails; without a Resend
    // sender every send throws. Fail the run (no retries) so the gap shows as
    // FAILED in Trigger.dev and in Sentry, not as a quiet "0 sent".
    const envError = preflightError('onboarding-email-schedule', [...REDIS_ENV, ...EMAIL_ENV]);
    if (envError || !redis) {
      logger.error(envError ?? 'onboarding-email-schedule: Upstash Redis client missing');
      throw new AbortTaskRunError(envError ?? 'Upstash Redis client missing');
    }

    const w = candidateWindows(now);
    const orgs = await db.organization.findMany({
      where: {
        isDemo: false,
        trialEndsAt: { not: null },
        OR: [
          { createdAt: { gte: w.createdAfter, lte: w.createdBefore }, onboardingCompleted: true },
          { trialEndsAt: { gte: w.trialEndedAfter, lte: w.trialEndedBefore } },
        ],
      },
      select: {
        id: true,
        name: true,
        locale: true,
        createdAt: true,
        onboardingCompleted: true,
        isDemo: true,
        hasAccess: true,
        trialEndsAt: true,
        identityProvider: true,
        billing: { select: { cardCollected: true, stripeSubscriptionId: true } },
        members: {
          where: { role: { contains: 'owner' }, deactivated: false },
          select: { user: { select: { name: true, email: true } } },
          take: 1,
        },
      },
    });

    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const org of orgs) {
      const owner = org.members[0]?.user;
      if (!owner?.email) {
        skipped++;
        continue;
      }

      const [connections, runs, already, publishedTrust, answeredQuestionnaire] = await Promise.all([
        db.integrationConnection.findMany({
          where: { organizationId: org.id, status: 'active' },
          select: { id: true, provider: { select: { slug: true, name: true } } },
        }),
        db.integrationCheckRun.findMany({
          where: { connection: { organizationId: org.id }, status: { in: ['success', 'failed'] } },
          select: {
            connectionId: true,
            checkId: true,
            checkName: true,
            status: true,
            failedCount: true,
            passedCount: true,
            createdAt: true,
            taskId: true,
          },
          orderBy: { createdAt: 'desc' },
          take: 1000,
        }),
        sentKeys(org.id),
        db.trust.findFirst({
          where: { organizationId: org.id, status: 'published' },
          select: { organizationId: true },
        }),
        db.questionnaire.findFirst({
          where: { organizationId: org.id, answeredQuestions: { gt: 0 } },
          select: { id: true },
        }),
      ]);

      const checks = summarizeCheckRuns(runs);
      const snapshot: OrgEmailSnapshot = {
        createdAt: org.createdAt,
        onboardingCompleted: org.onboardingCompleted,
        isDemo: org.isDemo,
        hasAccess: org.hasAccess,
        trialEndsAt: org.trialEndsAt,
        cardCollected: org.billing?.cardCollected ?? false,
        hasStripeSubscription: !!org.billing?.stripeSubscriptionId,
        activeConnectionCount: connections.length,
        identityProvider: org.identityProvider,
        checks,
        trustPortalPublished: !!publishedTrust,
        questionnaireAnswered: !!answeredQuestionnaire,
      };

      const key = selectEmail({ org: snapshot, alreadySent: already, now });
      if (!key) {
        skipped++;
        continue;
      }

      if (await isUserUnsubscribed(db, owner.email)) {
        // Record it so we do not re-check every hour.
        await markEmailSent(org.id, key);
        skipped++;
        continue;
      }

      const firstName = owner.name?.split(' ')[0] ?? '';
      const name = firstName || (org.locale === 'de' ? 'zusammen' : 'there');
      // Only locales the app routes; anything else would build a broken link.
      const locale = ['en', 'de', 'es', 'fr', 'it', 'nl'].includes(org.locale ?? '') ? org.locale! : 'en';
      const base = `${APP_URL}/${locale}/${org.id}`;
      let result: { success: boolean } = { success: false };

      try {
        switch (key) {
          case 'trust_1h': {
            result = await sendTrustPortalEmail({
              email: owner.email,
              // The copy has six locales; it greets without a name when none is known.
              name: firstName,
              organizationName: org.name,
              trustUrl: `${base}/trust`,
              locale,
            });
            break;
          }
          case 'questionnaire_24h': {
            result = await sendFirstQuestionnaireEmail({
              email: owner.email,
              name: firstName,
              organizationName: org.name,
              questionnaireUrl: `${base}/questionnaire`,
              locale,
            });
            break;
          }
          case 'connect_1h':
          case 'connect_24h': {
            const provider = providerForOrg(org.identityProvider);
            result = await sendConnectProviderEmail({
              email: owner.email,
              name,
              organizationName: org.name,
              providerName: provider.name,
              connectUrl: `${base}/integrations?q=${encodeURIComponent(provider.name)}`,
              attempt: key === 'connect_1h' ? 'first' : 'second',
              locale,
            });
            break;
          }
          case 'first_fix_d3': {
            const first = checks.firstFailing;
            if (!first) break;
            const providerName =
              connections.find((c) => c.id === first.connectionId)?.provider.name ??
              connections[0]?.provider.name ??
              'Your integration';
            result = await sendFirstFixEmail({
              email: owner.email,
              name,
              providerName,
              failingCount: checks.failing,
              firstCheckName: first.checkName,
              checkUrl: first.taskId ? `${base}/tasks/${first.taskId}` : `${base}/integrations`,
              locale,
            });
            break;
          }
          case 'summary_d10': {
            const [publishedPolicies, totalPolicies] = await Promise.all([
              db.policy.count({
                where: { organizationId: org.id, status: 'published', isArchived: false },
              }),
              db.policy.count({ where: { organizationId: org.id, isArchived: false } }),
            ]);
            result = await sendUsageSummaryEmail({
              email: owner.email,
              name,
              organizationName: org.name,
              connectedNames: connections.map((c) => c.provider.name),
              passingCount: checks.passing,
              failingCount: checks.failing,
              publishedPolicies,
              totalPolicies,
              dashboardUrl: base,
              locale,
            });
            break;
          }
          case 'winback_d30':
          case 'winback_d60': {
            const [policyCount, controlCount] = await Promise.all([
              db.policy.count({ where: { organizationId: org.id } }),
              db.control.count({ where: { organizationId: org.id } }),
            ]);
            result = await sendWinBackEmail({
              email: owner.email,
              name,
              organizationName: org.name,
              policyCount,
              controlCount,
              stage: key === 'winback_d60' ? 60 : 30,
              workspaceUrl: `${APP_URL}/${locale}/upgrade/${org.id}`,
              locale,
            });
            break;
          }
        }
      } catch (error) {
        logger.error('Behaviour email failed', {
          orgId: org.id,
          key,
          error: error instanceof Error ? error.message : String(error),
        });
      }

      if (result.success) {
        await markEmailSent(org.id, key);
        sent++;
        logger.info('Behaviour email sent', { orgId: org.id, key });
      } else {
        failed++;
      }
    }

    logger.info('Behaviour email schedule complete', { sent, skipped, failed, considered: orgs.length });
    // A send failure (e.g. an invalid Resend key) must not look like a quiet
    // "0 sent": fail the run so it shows in Trigger.dev and Sentry. Nothing was
    // marked as sent, so the next hourly run retries these orgs.
    if (failed > 0) {
      throw new Error(`Behaviour emails: ${failed} send(s) failed, ${sent} sent. See the [email] send failure logs.`);
    }
    return { success: true, sent, skipped, failed };
  },
});
