import { Injectable } from '@nestjs/common';
import { db } from '@db';

/** Clamp an optional limit into [1, 200], defaulting to 50 on missing/NaN. */
function clampLimit(limit?: number): number {
  const raw = limit ?? NaN;
  return Number.isFinite(raw) ? Math.min(Math.max(raw, 1), 200) : 50;
}

/**
 * Read-only queue for the self-heal v1 human console. Surfaces the check runs we
 * HELD as `inconclusive` (our-side / transient errors, hidden from the customer)
 * plus the OAuth connect errors the frontend captured — so an operator can see
 * "these checks are silently failing our-side, go fix the manifest" (which, in
 * this fork, means a code change + redeploy).
 *
 * No mutations, no candidate-code/test/rerun/reveal (that's v2, and needs a
 * dynamic-integration substrate the fork does not have).
 */
@Injectable()
export class IntegrationSelfHealService {
  /**
   * The inconclusive-runs queue: check runs held as `inconclusive`, newest
   * first, bounded. Only surfaces a run whose LATEST run for that
   * (connection, check) is STILL inconclusive — once a check recovers (or we fix
   * it) a newer run supersedes the hold, and the stale row drops off the queue.
   * Includes the evidence-task title (the check's intent) and a bounded sample
   * of failing results so the cause is diagnosable in one round-trip. Each row
   * carries `heldSince` (the run's completedAt) + `ageMs` so stale holds are
   * visible.
   */
  async listInconclusiveRuns(params: {
    providerSlug?: string;
    organizationId?: string;
    limit?: number;
  }) {
    const { providerSlug, organizationId } = params;
    const limit = clampLimit(params.limit);

    const candidates = await db.integrationCheckRun.findMany({
      where: {
        status: 'inconclusive',
        connection: {
          ...(organizationId ? { organizationId } : {}),
          ...(providerSlug ? { provider: { slug: providerSlug } } : {}),
        },
      },
      orderBy: { completedAt: 'desc' },
      take: limit,
      select: {
        id: true,
        checkId: true,
        checkName: true,
        status: true,
        failureClass: true,
        completedAt: true,
        createdAt: true,
        errorMessage: true,
        // taskId + task title = the check's INTENT (what it should verify).
        taskId: true,
        task: { select: { title: true } },
        connection: {
          select: {
            id: true,
            organizationId: true,
            provider: { select: { slug: true, name: true } },
          },
        },
        results: {
          where: { passed: false },
          // Bound the nested failing results — a check can emit many findings,
          // each with evidence. A sample is enough to diagnose.
          take: 20,
          orderBy: { collectedAt: 'asc' },
          select: {
            resourceId: true,
            resourceType: true,
            title: true,
            description: true,
            evidence: true,
          },
        },
      },
    });

    if (candidates.length === 0) return { runs: [], total: 0 };

    // Held `inconclusive` status is never cleared in place — runs are
    // append-only — so once a check recovers a newer run exists and the old
    // inconclusive row is stale. Keep a run only if it is the LATEST run for its
    // (connection, check) pair.
    const pairs = new Map<string, { connectionId: string; checkId: string }>();
    for (const run of candidates) {
      const key = `${run.connection.id}::${run.checkId}`;
      if (!pairs.has(key)) {
        pairs.set(key, { connectionId: run.connection.id, checkId: run.checkId });
      }
    }

    const latestPerPair = await db.integrationCheckRun.groupBy({
      by: ['connectionId', 'checkId'],
      where: { OR: Array.from(pairs.values()) },
      _max: { completedAt: true },
    });
    const latestByPair = new Map(
      latestPerPair.map((g) => [
        `${g.connectionId}::${g.checkId}`,
        g._max.completedAt?.getTime() ?? 0,
      ]),
    );

    const now = Date.now();
    const runs = candidates
      .filter((run) => {
        const latest = latestByPair.get(`${run.connection.id}::${run.checkId}`) ?? 0;
        // Keep only if no newer run (of any status) has superseded this hold.
        return (run.completedAt?.getTime() ?? 0) >= latest;
      })
      .map((run) => {
        const heldSince = run.completedAt ?? run.createdAt;
        return {
          ...run,
          heldSince,
          ageMs: heldSince ? now - heldSince.getTime() : null,
        };
      });

    return { runs, total: runs.length };
  }

  /**
   * Recently captured OAuth connect errors (recorded by the frontend on a failed
   * OAuth redirect). Newest first, bounded. Never contains secrets.
   */
  async listOAuthErrors(params: {
    organizationId?: string;
    providerSlug?: string;
    limit?: number;
  }) {
    const { organizationId, providerSlug } = params;
    const limit = clampLimit(params.limit);
    const errors = await db.integrationOAuthError.findMany({
      where: {
        ...(organizationId ? { organizationId } : {}),
        ...(providerSlug ? { providerSlug } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
    return { errors, total: errors.length };
  }
}
