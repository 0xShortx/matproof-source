'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { logAssetChange, resolveActorMemberId } from './_asset-change-log';

/**
 * Replace the set of Assets this Asset depends on (Strukturanalyse-
 * Abhängigkeiten). v1 prevents direct cycles (A↔B) — transitive cycles
 * are deferred to v2 when an Auto-Maximumprinzip job will validate the
 * full graph anyway.
 */
export const saveAssetDependenciesAction = authActionClient
  .inputSchema(
    z.object({
      assetId: z.string().min(1),
      dependsOnIds: z.array(z.string().min(1)).max(200),
    }),
  )
  .metadata({
    name: 'save-asset-dependencies',
    track: { event: 'save-asset-dependencies', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;
    const { assetId, dependsOnIds } = parsedInput;

    if (dependsOnIds.includes(assetId)) {
      throw new Error('Asset cannot depend on itself');
    }

    // Verify asset + every dependency belong to this org
    const idsToVerify = Array.from(new Set([assetId, ...dependsOnIds]));
    const assets = await db.asset.findMany({
      where: { id: { in: idsToVerify }, organizationId },
      select: { id: true },
    });
    if (assets.length !== idsToVerify.length) {
      throw new Error('One or more assets not found in this organization');
    }

    // Prevent direct cycles: any incoming dependency would be cyclic if that
    // dependency already lists `assetId` as one of its own dependencies.
    if (dependsOnIds.length > 0) {
      const inverse = await db.asset.findMany({
        where: {
          id: { in: dependsOnIds },
          dependsOn: { some: { id: assetId } },
        },
        select: { id: true, code: true },
      });
      if (inverse.length > 0) {
        const codes = inverse.map((a) => a.code).join(', ');
        throw new Error(
          `Direct cycle would be created — these assets already depend on this one: ${codes}`,
        );
      }
    }

    const before = await db.asset.findUnique({
      where: { id: assetId },
      include: { dependsOn: { select: { id: true, code: true } } },
    });

    await db.asset.update({
      where: { id: assetId },
      data: {
        dependsOn: {
          set: dependsOnIds.map((id) => ({ id })),
        },
      },
    });

    const after = await db.asset.findUnique({
      where: { id: assetId },
      include: { dependsOn: { select: { id: true, code: true } } },
    });

    const actorId = ctx.user ? await resolveActorMemberId(organizationId, ctx.user.id) : null;
    await logAssetChange({
      assetId,
      organizationId,
      changedById: actorId,
      changeType: 'dependencies_updated',
      before: {
        dependsOnCodes: before?.dependsOn.map((d) => d.code) ?? [],
      },
      after: {
        dependsOnCodes: after?.dependsOn.map((d) => d.code) ?? [],
      },
    });

    revalidatePath(`/[locale]/(app)/[orgId]/assets/${assetId}`, 'page');
    revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');
    return { success: true, count: dependsOnIds.length };
  });
