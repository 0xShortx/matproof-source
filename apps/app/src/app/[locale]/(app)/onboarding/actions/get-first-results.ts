'use server';

import { authWithOrgAccessClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { z } from 'zod';

const schema = z.object({
  organizationId: z.string().min(1),
});

export type FirstResultsCheck = {
  title: string;
  passed: boolean;
};

export type FirstResults = {
  connections: Array<{ providerSlug: string; providerName: string; status: string }>;
  /** pending/running while the first automatic run after connect is in flight. */
  runStatus: 'none' | 'running' | 'done';
  passedCount: number;
  failedCount: number;
  checks: FirstResultsCheck[];
  readiness: {
    /** Percent of relevant tasks done (0-100). */
    percent: number;
    doneTasks: number;
    totalTasks: number;
    /** Tasks done by an integration check (evidence collected automatically). */
    automatedDoneTasks: number;
  };
};

/**
 * Data for the onboarding "first results" screen: the automatic check run that
 * the OAuth callback starts (apps/api oauth.controller.ts), and a readiness
 * score from the org's tasks. Polled by the client while checks run.
 */
export const getFirstResults = authWithOrgAccessClient
  .inputSchema(schema)
  .metadata({
    name: 'get-first-results',
    track: { event: 'get-first-results', channel: 'server' },
  })
  .action(async ({ parsedInput }): Promise<FirstResults> => {
    const { organizationId } = parsedInput;

    const connections = await db.integrationConnection.findMany({
      where: { organizationId },
      select: {
        id: true,
        status: true,
        provider: { select: { slug: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const connectionIds = connections.map((c) => c.id);

    // Only the aggregate auto-run (checkId 'all', no task). Task-scoped runs
    // repeat the same checks and would double count.
    const runs =
      connectionIds.length > 0
        ? await db.integrationCheckRun.findMany({
            where: { connectionId: { in: connectionIds }, taskId: null },
            orderBy: { createdAt: 'desc' },
            take: connectionIds.length,
            select: {
              id: true,
              status: true,
              passedCount: true,
              failedCount: true,
            },
          })
        : [];

    let runStatus: FirstResults['runStatus'] = 'none';
    if (runs.length > 0) {
      runStatus = runs.some((r) => r.status === 'pending' || r.status === 'running')
        ? 'running'
        : 'done';
    } else if (connections.some((c) => c.status === 'active')) {
      // Connected, but the background run has not created its record yet.
      runStatus = 'running';
    }

    // Held runs (`inconclusive`) are our-side errors, never shown as failures.
    const finishedRuns = runs.filter((r) => r.status === 'success' || r.status === 'failed');
    const results =
      finishedRuns.length > 0
        ? await db.integrationCheckResult.findMany({
            where: { checkRunId: { in: finishedRuns.map((r) => r.id) } },
            select: { title: true, passed: true },
            orderBy: [{ passed: 'asc' }, { title: 'asc' }],
            take: 50,
          })
        : [];

    const tasks = await db.task.findMany({
      where: { organizationId, status: { not: 'not_relevant' } },
      select: { status: true, integrationLastRunAt: true },
    });
    const doneTasks = tasks.filter((t) => t.status === 'done');

    return {
      connections: connections.map((c) => ({
        providerSlug: c.provider.slug,
        providerName: c.provider.name,
        status: c.status,
      })),
      runStatus,
      passedCount: finishedRuns.reduce((sum, r) => sum + r.passedCount, 0),
      failedCount: finishedRuns.reduce((sum, r) => sum + r.failedCount, 0),
      checks: results,
      readiness: {
        percent: tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0,
        doneTasks: doneTasks.length,
        totalTasks: tasks.length,
        automatedDoneTasks: doneTasks.filter((t) => t.integrationLastRunAt !== null).length,
      },
    };
  });
