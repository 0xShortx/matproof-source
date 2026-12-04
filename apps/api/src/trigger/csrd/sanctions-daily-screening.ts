import { db, SanctionsStatus, EsgEventType } from '@matproof/db';
import { logger, schedules, task } from '@trigger.dev/sdk';
import { Redis } from '@upstash/redis';
import {
  OpenSanctionsApiError,
  screenCompanyAgainstSanctions,
} from '../../csrd/opensanctions';

/**
 * Daily sanctions screening for all vendors with ESG profiles.
 * Runs at 01:00 UTC every day.
 *
 * Required by CSDDD Art. 7 — must screen against:
 *   - EU Consolidated Sanctions List (EU FSF)
 *   - UN Security Council list
 *   - OFAC SDN (US)
 *   - UK Sanctions List (UKSL)
 *
 * We use OpenSanctions API (aggregates all 4 above + 40 more lists).
 * API docs: https://www.opensanctions.org/api/
 *
 * Cost controls (added 2026-05-27):
 *   - SANCTIONS_DAILY_MAX (default 500) caps queries/day → hard $ ceiling
 *     at $0.12/query that is $60/day = $1800/month.
 *   - SANCTIONS_STALE_AFTER_DAYS (default 7) skips profiles screened
 *     within the window — sanctions lists move ~weekly, not daily.
 *   - Active-org filter: only screens orgs with at least one currently-
 *     valid Better-Auth session. Dormant trials don't burn budget.
 *
 *   Stacked, ~80-90% query reduction with zero UX change. CSDDD Art. 7
 *   says "regular", not "daily" — weekly cadence is industry baseline.
 */

const DAILY_QUERY_BUDGET = Math.max(
  1,
  parseInt(process.env.SANCTIONS_DAILY_MAX ?? '500', 10) || 500,
);
const STALE_AFTER_DAYS = Math.max(
  1,
  parseInt(process.env.SANCTIONS_STALE_AFTER_DAYS ?? '7', 10) || 7,
);

const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

function todayKey(): string {
  // YYYY-MM-DD UTC — cron is UTC so this aligns with budget windows
  return `sanctions:queries:${new Date().toISOString().slice(0, 10)}`;
}

export const sanctionsDailyScreening = schedules.task({
  id: 'csrd-sanctions-daily-screening',
  cron: '0 1 * * *', // Every day at 01:00 UTC
  maxDuration: 60 * 60, // 1 hour max
  run: async (payload) => {
    logger.info('Daily CSRD sanctions screening started', {
      scheduledAt: payload.timestamp,
    });

    // Auth failures need human action (rotate key), not a retry storm.
    // Bail early so we don't queue N child tasks that all 401 → N Sentry
    // events per day. Surfaces as one logger.error in the Trigger.dev
    // dashboard instead.
    if (!process.env.OPENSANCTIONS_API_KEY) {
      logger.error(
        'OPENSANCTIONS_API_KEY not set in Trigger.dev env — skipping run. Rotate the GitHub secret then redeploy to sync.',
      );
      return { screened: 0, skipped: true, reason: 'missing_api_key' };
    }

    // Find orgs with a currently-valid session — only customers who are
    // actively using the product. Better-Auth's Session.activeOrganizationId
    // is set when the user has selected an active org and the session
    // hasn't expired (typically 30-day rolling window).
    const now = new Date();
    const activeSessionOrgs = await db.session.findMany({
      where: {
        expiresAt: { gt: now },
        activeOrganizationId: { not: null },
      },
      select: { activeOrganizationId: true },
      distinct: ['activeOrganizationId'],
    });
    const activeOrgIds = activeSessionOrgs
      .map((s) => s.activeOrganizationId)
      .filter((id): id is string => id !== null);

    if (activeOrgIds.length === 0) {
      logger.info('No orgs with active sessions — skipping sanctions screening');
      return { screened: 0, skipped: true, reason: 'no_active_orgs' };
    }

    // Find ESG-monitored vendors of active orgs that haven't been screened
    // within the staleness window. take: DAILY_QUERY_BUDGET is the hard cap.
    const staleCutoff = new Date(
      now.getTime() - STALE_AFTER_DAYS * 24 * 60 * 60 * 1000,
    );
    const profiles = await db.vendorEsgProfile.findMany({
      where: {
        vendor: { organizationId: { in: activeOrgIds } },
        OR: [
          { sanctionsLastChecked: null },
          { sanctionsLastChecked: { lt: staleCutoff } },
        ],
      },
      orderBy: { sanctionsLastChecked: { sort: 'asc', nulls: 'first' } },
      take: DAILY_QUERY_BUDGET,
      select: {
        id: true,
        vendorId: true,
        vendor: {
          select: {
            id: true,
            name: true,
            leiCode: true,
          },
        },
      },
    });

    if (profiles.length === 0) {
      logger.info(
        `No vendors due for screening (active orgs: ${activeOrgIds.length}, stale-after: ${STALE_AFTER_DAYS}d)`,
      );
      return { screened: 0, skipped: true, reason: 'none_stale' };
    }

    logger.info(
      `Screening ${profiles.length} vendors (budget: ${DAILY_QUERY_BUDGET}/day, stale-after: ${STALE_AFTER_DAYS}d, active orgs: ${activeOrgIds.length})`,
    );

    const results = await screenVendorBatchTask.batchTrigger(
      profiles.map((p) => ({
        payload: {
          vendorId: p.vendorId,
          vendorName: p.vendor.name,
          leiCode: p.vendor.leiCode ?? undefined,
        },
      })),
    );

    logger.info(`Triggered ${profiles.length} screening tasks`);

    return {
      screened: profiles.length,
      batchId: results.batchId,
    };
  },
});

/**
 * Screen a single vendor against OpenSanctions API.
 * Called by the daily schedule above.
 */
export const screenVendorBatchTask = task({
  id: 'csrd-screen-single-vendor',
  retry: {
    maxAttempts: 3,
    factor: 2,
    minTimeoutInMs: 2000,
    maxTimeoutInMs: 30_000,
    randomize: true,
  },
  run: async (payload: {
    vendorId: string;
    vendorName: string;
    leiCode?: string;
  }) => {
    const { vendorId, vendorName, leiCode } = payload;

    // Daily budget check — covers both the cron AND on-demand triggers
    // from csrd.service.ts. Redis is shared with onboarding-email cron.
    // Skipping the check when Redis is unset is intentional: the schedule
    // task already capped via `take: DAILY_QUERY_BUDGET`, so we don't
    // hard-fail if Redis is down.
    if (redis) {
      const key = todayKey();
      const count = await redis.incr(key);
      if (count === 1) {
        // 48h TTL so the counter survives day rollover edge cases without
        // accumulating indefinitely
        await redis.expire(key, 48 * 60 * 60);
      }
      if (count > DAILY_QUERY_BUDGET) {
        logger.warn('Daily OpenSanctions budget exceeded, skipping vendor', {
          count,
          budget: DAILY_QUERY_BUDGET,
          vendorId,
        });
        return {
          vendorId,
          status: 'quota_exceeded' as const,
          matchCount: 0,
        };
      }
    }

    let matches: Awaited<
      ReturnType<typeof screenCompanyAgainstSanctions>
    >['matches'];
    let totalResults: number;
    try {
      ({ matches, totalResults } = await screenCompanyAgainstSanctions({
        name: vendorName,
        leiCode,
        apiKey: process.env.OPENSANCTIONS_API_KEY,
      }));
    } catch (error) {
      // 401/403 = key rotation/invalidation. Throwing here triggers
      // Trigger.dev's retry-then-Sentry path, producing one event per
      // vendor per day. Auth issues need human action; surface as a
      // single logger.error and exit cleanly so the schedule reports
      // a clear "auth_error" without polluting Sentry.
      if (error instanceof OpenSanctionsApiError && error.isAuthError) {
        logger.error('OpenSanctions auth failure — rotate API key', {
          status: error.status,
          body: error.body.slice(0, 200),
          vendorId,
        });
        return { vendorId, status: 'auth_error' as const, matchCount: 0 };
      }
      throw error;
    }

    const hasMatch = matches.length > 0;
    const status = hasMatch
      ? SanctionsStatus.potential_match
      : SanctionsStatus.clear;

    // Update ESG profile
    await db.vendorEsgProfile.update({
      where: { vendorId },
      data: {
        sanctionsStatus: status,
        sanctionsLastChecked: new Date(),
        sanctionsMatchCount: matches.length,
        sanctionsMatchData: hasMatch ? matches : undefined,
      },
    });

    // Write immutable audit log
    await db.esgMonitoringLog.create({
      data: {
        vendorId,
        eventType: hasMatch
          ? EsgEventType.sanctions_match_found
          : EsgEventType.sanctions_check_clear,
        summary: hasMatch
          ? `${matches.length} potential sanctions match(es) for "${vendorName}"`
          : `Sanctions clear for "${vendorName}"`,
        data: {
          matchCount: matches.length,
          matches,
          apiResponse: { totalResults },
        },
        source: 'opensanctions_api',
      },
    });

    if (hasMatch) {
      logger.warn(`Sanctions match found for vendor ${vendorId}`, {
        vendorName,
        matchCount: matches.length,
        topMatch: matches[0],
      });
    }

    return { vendorId, status, matchCount: matches.length };
  },
});
