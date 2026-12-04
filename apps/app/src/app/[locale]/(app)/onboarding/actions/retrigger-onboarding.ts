'use server';

import { authWithOrgAccessClient } from '@/actions/safe-action';
import { onboardOrganization as onboardOrganizationTask } from '@/trigger/tasks/onboarding/onboard-organization';
import { db } from '@db/server';
import { runs, tasks } from '@trigger.dev/sdk';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const schema = z.object({
  organizationId: z.string(),
});

export const retriggerOnboarding = authWithOrgAccessClient
  .inputSchema(schema)
  .metadata({
    name: 'retrigger-onboarding',
    track: { event: 'retrigger-onboarding', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    try {
      // Owners/admins only — anyone else should ping support rather than retry.
      if (!ctx.member.role?.includes('owner') && !ctx.member.role?.includes('admin')) {
        return { success: false, error: 'Only owners or admins can retry onboarding.' };
      }

      const existing = await db.onboarding.findUnique({
        where: { organizationId: parsedInput.organizationId },
        select: { triggerJobId: true, triggerJobCompleted: true },
      });

      // If the previous run is still alive, cancel it so we don't leave orphans
      // racing the new one (matters if a previous attempt is mid-execution and
      // about to mutate org state).
      if (existing?.triggerJobId) {
        try {
          await runs.cancel(existing.triggerJobId);
        } catch {
          // Already terminal — ignore.
        }
      }

      const handle = await tasks.trigger<typeof onboardOrganizationTask>('onboard-organization', {
        organizationId: parsedInput.organizationId,
      });

      await db.onboarding.update({
        where: { organizationId: parsedInput.organizationId },
        data: { triggerJobId: handle.id, triggerJobCompleted: false },
      });

      (await cookies()).set('publicAccessToken', handle.publicAccessToken);

      revalidatePath(`/${parsedInput.organizationId}`, 'layout');

      return {
        success: true,
        handle: handle.id,
        publicAccessToken: handle.publicAccessToken,
      };
    } catch (error) {
      console.error('[retrigger-onboarding] failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to re-trigger onboarding',
      };
    }
  });
