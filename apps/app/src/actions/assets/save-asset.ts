'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { AssetType, SchutzbedarfDerivation, SchutzbedarfLevel } from '@db';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { logAssetChange, resolveActorMemberId, snapshot } from './_asset-change-log';

const ASSET_TYPE_VALUES = Object.values(AssetType) as [AssetType, ...AssetType[]];
const SCHUTZBEDARF_LEVEL_VALUES = Object.values(SchutzbedarfLevel) as [
  SchutzbedarfLevel,
  ...SchutzbedarfLevel[],
];
const SCHUTZBEDARF_DERIVATION_VALUES = Object.values(SchutzbedarfDerivation) as [
  SchutzbedarfDerivation,
  ...SchutzbedarfDerivation[],
];

/**
 * Create or update a BSI Asset (Schutzbedarfsanalyse record). Identity
 * is by `(organizationId, code)` so customers keep their BSI Kürzel
 * stable across edits — calling save with the same code twice updates
 * the existing row instead of creating a duplicate.
 */
export const saveAssetAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(), // present when editing
      code: z.string().min(1).max(64),
      name: z.string().min(1).max(256),
      description: z.string().max(4000).optional().nullable(),
      type: z.enum(ASSET_TYPE_VALUES),
      parentId: z.string().optional().nullable(),
      informationDomainId: z.string().optional().nullable(),
      confidentialityRating: z.enum(SCHUTZBEDARF_LEVEL_VALUES),
      integrityRating: z.enum(SCHUTZBEDARF_LEVEL_VALUES),
      availabilityRating: z.enum(SCHUTZBEDARF_LEVEL_VALUES),
      confidentialityJustification: z.string().max(4000).optional().nullable(),
      integrityJustification: z.string().max(4000).optional().nullable(),
      availabilityJustification: z.string().max(4000).optional().nullable(),
      confidentialityDerivation: z.enum(SCHUTZBEDARF_DERIVATION_VALUES),
      integrityDerivation: z.enum(SCHUTZBEDARF_DERIVATION_VALUES),
      availabilityDerivation: z.enum(SCHUTZBEDARF_DERIVATION_VALUES),
      isCriticalOrImportantFunction: z.boolean().default(false),
      recoveryTimeObjectiveMinutes: z.number().int().min(0).max(525600).optional().nullable(),
      recoveryPointObjectiveMinutes: z.number().int().min(0).max(525600).optional().nullable(),
      cifJustification: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-asset',
    track: { event: 'save-asset', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const data = {
      code: parsedInput.code.trim(),
      name: parsedInput.name.trim(),
      description: parsedInput.description?.trim() || null,
      type: parsedInput.type,
      parentId: parsedInput.parentId || null,
      informationDomainId: parsedInput.informationDomainId || null,
      confidentialityRating: parsedInput.confidentialityRating,
      integrityRating: parsedInput.integrityRating,
      availabilityRating: parsedInput.availabilityRating,
      confidentialityJustification: parsedInput.confidentialityJustification?.trim() || null,
      integrityJustification: parsedInput.integrityJustification?.trim() || null,
      availabilityJustification: parsedInput.availabilityJustification?.trim() || null,
      confidentialityDerivation: parsedInput.confidentialityDerivation,
      integrityDerivation: parsedInput.integrityDerivation,
      availabilityDerivation: parsedInput.availabilityDerivation,
      isCriticalOrImportantFunction: parsedInput.isCriticalOrImportantFunction,
      recoveryTimeObjectiveMinutes: parsedInput.recoveryTimeObjectiveMinutes ?? null,
      recoveryPointObjectiveMinutes: parsedInput.recoveryPointObjectiveMinutes ?? null,
      cifJustification: parsedInput.cifJustification?.trim() || null,
    };

    const actorId = ctx.user ? await resolveActorMemberId(organizationId, ctx.user.id) : null;

    if (parsedInput.id) {
      // Edit — verify it belongs to the org before updating
      const existing = await db.asset.findUnique({
        where: { id: parsedInput.id },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Asset not found');
      }
      const updated = await db.asset.update({
        where: { id: parsedInput.id },
        data,
      });
      await logAssetChange({
        assetId: updated.id,
        organizationId,
        changedById: actorId,
        changeType: 'updated',
        before: snapshot(existing),
        after: snapshot(updated),
      });
      revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');
      revalidatePath(`/[locale]/(app)/[orgId]/assets/${updated.id}`, 'page');
      return { success: true, assetId: updated.id, action: 'updated' as const };
    }

    // Create
    const created = await db.asset.create({
      data: {
        ...data,
        organizationId,
      },
    });
    await logAssetChange({
      assetId: created.id,
      organizationId,
      changedById: actorId,
      changeType: 'created',
      before: null,
      after: snapshot(created),
    });
    revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');
    return { success: true, assetId: created.id, action: 'created' as const };
  });

/** Delete a single Asset. Cascades to STRIDE analysis via FK ON DELETE CASCADE. */
export const deleteAssetAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-asset',
    track: { event: 'delete-asset', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }

    const existing = await db.asset.findUnique({
      where: { id: parsedInput.id },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Asset not found');
    }

    const actorId = ctx.user ? await resolveActorMemberId(session.activeOrganizationId, ctx.user.id) : null;

    await db.asset.delete({ where: { id: parsedInput.id } });
    await logAssetChange({
      assetId: existing.id,
      organizationId: session.activeOrganizationId,
      changedById: actorId,
      changeType: 'deleted',
      before: snapshot(existing),
      after: null,
    });
    revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');
    return { success: true };
  });
