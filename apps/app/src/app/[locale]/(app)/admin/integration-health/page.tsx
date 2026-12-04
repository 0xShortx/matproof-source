import { db } from '@db/server';

export const dynamic = 'force-dynamic';

/**
 * Self-heal console (v1) — read-only. Lists the integration check runs we HELD
 * as `inconclusive` (our-side / transient errors, hidden from customers so they
 * never see a false compliance red) plus the OAuth connect errors the frontend
 * captured. An operator reads this to find checks that are silently failing
 * our-side and fix the manifest (a code change + redeploy in this fork).
 *
 * Access is gated by the admin layout (isPlatformAdmin). Reads the DB directly;
 * the canonical dedupe logic also lives in the API's IntegrationSelfHealService
 * (GET /v1/internal/integration-selfheal/*).
 */

/**
 * The warning and error lines a run recorded, newest last, capped for the table.
 *
 * A held run shows failureClass "execution_error" and an errorMessage, which
 * says something broke but not what. The interpreter's own lines say which path
 * it called and what came back.
 */
function warningsOf(logs: unknown): string[] {
  if (!Array.isArray(logs)) return [];
  return (logs as Array<{ level?: string; message?: string }>)
    .filter((l) => l?.level === 'warn' || l?.level === 'error')
    .map((l) => l.message ?? '')
    .filter(Boolean)
    .slice(-3);
}

function formatAge(ms: number | null): string {
  if (ms === null) return '—';
  const mins = Math.floor(ms / 60000);
  if (mins < 60) return `${mins}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}d ${hours % 24}h`;
}

async function getInconclusiveRuns() {
  const candidates = await db.integrationCheckRun.findMany({
    where: { status: 'inconclusive' },
    orderBy: { completedAt: 'desc' },
    take: 200,
    select: {
      id: true,
      checkId: true,
      checkName: true,
      failureClass: true,
      completedAt: true,
      createdAt: true,
      errorMessage: true,
      // The run's own account of what it did. Held runs are exactly the ones we
      // need to diagnose, and this was stored but never surfaced anywhere.
      logs: true,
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
        take: 5,
        orderBy: { collectedAt: 'asc' },
        select: { resourceId: true, title: true },
      },
    },
  });

  if (candidates.length === 0) return [];

  // Keep only runs whose LATEST run for the (connection, check) pair is still
  // inconclusive — recovered holds drop off.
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
  return candidates
    .filter((run) => {
      const latest = latestByPair.get(`${run.connection.id}::${run.checkId}`) ?? 0;
      return (run.completedAt?.getTime() ?? 0) >= latest;
    })
    .map((run) => {
      const heldSince = run.completedAt ?? run.createdAt;
      return { ...run, heldSince, ageMs: heldSince ? now - heldSince.getTime() : null };
    });
}

export default async function IntegrationHealthPage() {
  const [runs, oauthErrors] = await Promise.all([
    getInconclusiveRuns(),
    db.integrationOAuthError.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-10">
      <div>
        <h2 className="text-xl font-semibold">Integration Health — Self-Heal Queue</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Held (inconclusive) check runs are our-side or transient failures. They are
          hidden from the customer (never shown as a red compliance failure) and queued
          here for us to fix. Watch the <strong>Age</strong> column — a stale hold means a
          check has been silently failing and needs a manifest fix + redeploy.
        </p>
      </div>

      <section>
        <h3 className="mb-3 text-sm font-medium">
          Inconclusive runs{' '}
          <span className="text-muted-foreground">({runs.length})</span>
        </h3>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground">No held runs. All checks are healthy.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Provider</th>
                  <th className="px-3 py-2 font-medium">Check</th>
                  <th className="px-3 py-2 font-medium">Task intent</th>
                  <th className="px-3 py-2 font-medium">Org</th>
                  <th className="px-3 py-2 font-medium">Class</th>
                  <th className="px-3 py-2 font-medium">Error</th>
                  <th className="px-3 py-2 font-medium">Age</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr key={run.id} className="border-t align-top">
                    <td className="px-3 py-2 whitespace-nowrap">
                      {run.connection.provider?.name ?? run.connection.provider?.slug ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-medium">{run.checkName}</div>
                      <div className="text-xs text-muted-foreground">{run.checkId}</div>
                    </td>
                    <td className="px-3 py-2">{run.task?.title ?? '—'}</td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono text-xs">
                      {run.connection.organizationId}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs">
                      {run.failureClass ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="max-w-md truncate text-xs text-destructive" title={run.errorMessage ?? ''}>
                        {run.errorMessage ?? '—'}
                      </div>
                      {run.results.length > 0 && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          {run.results.length} sample failing result(s)
                        </div>
                      )}
                      {/* The run's own warnings. errorMessage says a check
                          failed; these say which path returned what, which is
                          the difference between knowing and guessing. */}
                      {warningsOf(run.logs).map((line, i) => (
                        <div
                          key={i}
                          className="mt-1 max-w-md truncate font-mono text-xs text-amber-700 dark:text-amber-400"
                          title={line}
                        >
                          {line}
                        </div>
                      ))}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs">{formatAge(run.ageMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h3 className="mb-3 text-sm font-medium">
          Recent OAuth connect errors{' '}
          <span className="text-muted-foreground">({oauthErrors.length})</span>
        </h3>
        {oauthErrors.length === 0 ? (
          <p className="text-sm text-muted-foreground">No captured OAuth connect errors.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">When</th>
                  <th className="px-3 py-2 font-medium">Provider</th>
                  <th className="px-3 py-2 font-medium">Org</th>
                  <th className="px-3 py-2 font-medium">Error</th>
                  <th className="px-3 py-2 font-medium">Description</th>
                </tr>
              </thead>
              <tbody>
                {oauthErrors.map((err) => (
                  <tr key={err.id} className="border-t align-top">
                    <td className="px-3 py-2 whitespace-nowrap text-xs">
                      {err.createdAt.toISOString().slice(0, 16).replace('T', ' ')}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">{err.providerSlug}</td>
                    <td className="px-3 py-2 whitespace-nowrap font-mono text-xs">
                      {err.organizationId}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap text-xs">{err.errorCode ?? '—'}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {err.errorDescription ?? '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
