'use server';

import { authWithOrgAccessClient } from '@/actions/safe-action';
import { onboardOrganization as onboardOrganizationTask } from '@/trigger/tasks/onboarding/onboard-organization';
import { db } from '@db/server';
import * as Sentry from '@sentry/nextjs';
import { runs, tasks } from '@trigger.dev/sdk';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { z } from 'zod';

/**
 * Total onboard-organization runs we allow per org (first run + silent
 * restarts). Past this, the failure stays in Sentry for Malte and the user
 * keeps seeing "Preparing your policies" instead of an error.
 */
const MAX_RUNS_PER_ORG = 3;

const schema = z.object({
  organizationId: z.string(),
  failedRunId: z.string(),
  failedStatus: z.string().max(40),
  errorMessage: z.string().max(500).optional(),
});

/**
 * Silent recovery for a failed AI scaffold (onboard-organization), called by
 * OnboardingTracker instead of showing the user an error. Reports to Sentry,
 * then restarts the job once per failed run, capped per org.
 */
export const recoverOnboarding = authWithOrgAccessClient
  .inputSchema(schema)
  .metadata({
    name: 'recover-onboarding',
    track: { event: 'recover-onboarding', channel: 'server' },
  })
  .action(async ({ parsedInput }) => {
    const { organizationId, failedRunId, failedStatus, errorMessage } = parsedInput;

    Sentry.captureMessage('onboard-organization run failed', {
      level: 'error',
      tags: { area: 'onboarding', organizationId, runStatus: failedStatus },
      extra: { runId: failedRunId, errorMessage },
    });

    try {
      const onboarding = await db.onboarding.findUnique({
        where: { organizationId },
        select: { triggerJobId: true, triggerJobCompleted: true },
      });

      // Another tab (or a previous call) already restarted it, or it finished.
      if (!onboarding || onboarding.triggerJobCompleted || onboarding.triggerJobId !== failedRunId) {
        return { success: true, restarted: false };
      }

      const previousRuns = await runs.list({
        tag: `org:${organizationId}`,
        taskIdentifier: 'onboard-organization',
        limit: MAX_RUNS_PER_ORG + 1,
      });
      if (previousRuns.data.length >= MAX_RUNS_PER_ORG) {
        Sentry.captureMessage('onboard-organization retry cap reached', {
          level: 'error',
          tags: { area: 'onboarding', organizationId },
          extra: { runs: previousRuns.data.length },
        });
        return { success: true, restarted: false };
      }

      const handle = await tasks.trigger<typeof onboardOrganizationTask>(
        'onboard-organization',
        { organizationId },
        { tags: [`org:${organizationId}`] },
      );

      await db.onboarding.update({
        where: { organizationId },
        data: { triggerJobId: handle.id, triggerJobCompleted: false },
      });

      (await cookies()).set('publicAccessToken', handle.publicAccessToken);
      revalidatePath(`/${organizationId}`, 'layout');

      return { success: true, restarted: true };
    } catch (error) {
      Sentry.captureException(error, {
        tags: { area: 'onboarding', organizationId },
      });
      return { success: false, restarted: false };
    }
  });
