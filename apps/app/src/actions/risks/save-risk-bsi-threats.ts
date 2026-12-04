'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

/**
 * Replace the set of BSI Elementare Gefährdungen attached to a risk.
 * Uses Prisma's relation `set` semantics: any threat in `threatIds`
 * becomes connected, any currently-connected threat not in the list
 * is disconnected.
 *
 * Auth: org membership + risk-belongs-to-org enforced explicitly so
 * the action can't be used to mutate other tenants' risks.
 */
export const saveRiskBsiThreatsAction = authActionClient
  .inputSchema(
    z.object({
      riskId: z.string().min(1),
      threatIds: z.array(z.string().min(1)).max(47), // 47 is the full catalog size
    }),
  )
  .metadata({
    name: 'save-risk-bsi-threats',
    track: {
      event: 'save-risk-bsi-threats',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { riskId, threatIds } = parsedInput;
    const { session } = ctx;

    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }

    const risk = await db.risk.findUnique({
      where: { id: riskId },
      select: { id: true, organizationId: true },
    });

    if (!risk || risk.organizationId !== session.activeOrganizationId) {
      throw new Error('Risk not found');
    }

    await db.risk.update({
      where: { id: riskId },
      data: {
        bsiThreats: {
          set: threatIds.map((id) => ({ id })),
        },
      },
    });

    revalidatePath(`/[locale]/(app)/[orgId]/risk/${riskId}`, 'page');

    return { success: true, count: threatIds.length };
  });
