'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const SUBSTITUTABILITY_VALUES = [
  'highly_substitutable',
  'substitutable',
  'not_substitutable',
  'not_assessed',
] as const;

export const saveIctArrangementAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(),
      vendorId: z.string().min(1),
      referenceNumber: z.string().min(1).max(128),
      functionIdentifier: z.string().max(128).optional().nullable(),
      ictServiceType: z.string().max(256).optional().nullable(),
      functionDescription: z.string().max(4000).optional().nullable(),
      contractStartDate: z.string().optional().nullable(),
      contractEndDate: z.string().optional().nullable(),
      contractAutoRenewal: z.boolean().default(false),
      contractNoticeDays: z.number().int().min(0).max(36500).optional().nullable(),
      contractCountry: z.string().length(2).optional().nullable(),
      supportsCif: z.boolean().default(false),
      substitutability: z.enum(SUBSTITUTABILITY_VALUES).optional().nullable(),
      substitutabilityReason: z.string().max(4000).optional().nullable(),
      hasExitStrategy: z.boolean().default(false),
      exitStrategyLastTestedAt: z.string().optional().nullable(),
      subcontractorSummary: z.string().max(4000).optional().nullable(),
      isDiscontinued: z.boolean().default(false),
      discontinuationReason: z.string().max(4000).optional().nullable(),
      discontinuationDate: z.string().optional().nullable(),
      notes: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-ict-arrangement',
    track: { event: 'save-ict-arrangement', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    // Verify vendor belongs to org
    const vendor = await db.vendor.findUnique({
      where: { id: parsedInput.vendorId },
      select: { id: true, organizationId: true },
    });
    if (!vendor || vendor.organizationId !== organizationId) {
      throw new Error('Vendor not found');
    }

    const parseDate = (v: string | null | undefined) => (v ? new Date(v) : null);

    const data = {
      vendorId: parsedInput.vendorId,
      referenceNumber: parsedInput.referenceNumber.trim(),
      functionIdentifier: parsedInput.functionIdentifier?.trim() || null,
      ictServiceType: parsedInput.ictServiceType?.trim() || null,
      functionDescription: parsedInput.functionDescription?.trim() || null,
      contractStartDate: parseDate(parsedInput.contractStartDate),
      contractEndDate: parseDate(parsedInput.contractEndDate),
      contractAutoRenewal: parsedInput.contractAutoRenewal,
      contractNoticeDays: parsedInput.contractNoticeDays ?? null,
      contractCountry: parsedInput.contractCountry?.toUpperCase() || null,
      supportsCif: parsedInput.supportsCif,
      substitutability: parsedInput.substitutability ?? null,
      substitutabilityReason: parsedInput.substitutabilityReason?.trim() || null,
      hasExitStrategy: parsedInput.hasExitStrategy,
      exitStrategyLastTestedAt: parseDate(parsedInput.exitStrategyLastTestedAt),
      subcontractorSummary: parsedInput.subcontractorSummary?.trim() || null,
      isDiscontinued: parsedInput.isDiscontinued,
      discontinuationReason: parsedInput.discontinuationReason?.trim() || null,
      discontinuationDate: parseDate(parsedInput.discontinuationDate),
      notes: parsedInput.notes?.trim() || null,
    };

    if (parsedInput.id) {
      const existing = await db.ictThirdPartyArrangement.findUnique({
        where: { id: parsedInput.id },
        select: { id: true, organizationId: true },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Arrangement not found');
      }
      const updated = await db.ictThirdPartyArrangement.update({
        where: { id: parsedInput.id },
        data,
      });
      revalidatePath(`/[locale]/(app)/[orgId]/security/ict-third-parties`, 'page');
      return { success: true, id: updated.id, action: 'updated' as const };
    }

    const created = await db.ictThirdPartyArrangement.create({
      data: { ...data, organizationId },
    });
    revalidatePath(`/[locale]/(app)/[orgId]/security/ict-third-parties`, 'page');
    return { success: true, id: created.id, action: 'created' as const };
  });

export const deleteIctArrangementAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-ict-arrangement',
    track: { event: 'delete-ict-arrangement', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const existing = await db.ictThirdPartyArrangement.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, organizationId: true },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Arrangement not found');
    }
    await db.ictThirdPartyArrangement.delete({ where: { id: parsedInput.id } });
    revalidatePath(`/[locale]/(app)/[orgId]/security/ict-third-parties`, 'page');
    return { success: true };
  });
