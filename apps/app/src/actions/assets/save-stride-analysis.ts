'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

import { logAssetChange, snapshot } from './_asset-change-log';

/**
 * Upsert the STRIDE analysis for a given Asset. 1:1 — exactly one
 * analysis per asset, calling save again replaces the row. Sets
 * reviewedAt + reviewedBy from the current session every save so the
 * audit trail answers "when was this last reviewed and by whom?"
 * without requiring an explicit "approve" step.
 */
export const saveStrideAnalysisAction = authActionClient
  .inputSchema(
    z.object({
      assetId: z.string().min(1),
      spoofing: z.boolean(),
      tampering: z.boolean(),
      repudiation: z.boolean(),
      informationDisclosure: z.boolean(),
      denialOfService: z.boolean(),
      elevationOfPrivilege: z.boolean(),
      spoofingNotes: z.string().max(4000).optional().nullable(),
      tamperingNotes: z.string().max(4000).optional().nullable(),
      repudiationNotes: z.string().max(4000).optional().nullable(),
      informationDisclosureNotes: z.string().max(4000).optional().nullable(),
      denialOfServiceNotes: z.string().max(4000).optional().nullable(),
      elevationOfPrivilegeNotes: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-stride-analysis',
    track: { event: 'save-stride-analysis', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }

    const organizationId = session.activeOrganizationId;
    const { assetId, ...analysisFields } = parsedInput;

    // Verify the asset belongs to this org
    const asset = await db.asset.findUnique({
      where: { id: assetId },
      select: { id: true, organizationId: true },
    });
    if (!asset || asset.organizationId !== organizationId) {
      throw new Error('Asset not found');
    }

    // Look up the Member id for reviewedBy (Members are per-org)
    const member = await db.member.findFirst({
      where: { userId: session.userId, organizationId, deactivated: false },
      select: { id: true },
    });

    const data = {
      ...analysisFields,
      spoofingNotes: analysisFields.spoofingNotes?.trim() || null,
      tamperingNotes: analysisFields.tamperingNotes?.trim() || null,
      repudiationNotes: analysisFields.repudiationNotes?.trim() || null,
      informationDisclosureNotes: analysisFields.informationDisclosureNotes?.trim() || null,
      denialOfServiceNotes: analysisFields.denialOfServiceNotes?.trim() || null,
      elevationOfPrivilegeNotes: analysisFields.elevationOfPrivilegeNotes?.trim() || null,
      reviewedAt: new Date(),
      reviewedBy: member?.id ?? null,
    };

    const beforeAnalysis = await db.assetStrideAnalysis.findUnique({ where: { assetId } });

    const updated = await db.assetStrideAnalysis.upsert({
      where: { assetId },
      create: { assetId, ...data },
      update: data,
    });

    await logAssetChange({
      assetId,
      organizationId,
      changedById: member?.id ?? null,
      changeType: 'stride_updated',
      before: snapshot(beforeAnalysis),
      after: snapshot(updated),
    });

    revalidatePath(`/[locale]/(app)/[orgId]/assets/${assetId}`, 'page');
    revalidatePath(`/[locale]/(app)/[orgId]/assets`, 'page');

    return { success: true };
  });
