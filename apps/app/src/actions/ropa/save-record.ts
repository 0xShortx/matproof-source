'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

const ROLE_VALUES = ['CONTROLLER', 'PROCESSOR'] as const;
const STATUS_VALUES = [
  'DRAFT',
  'IN_REVIEW',
  'APPROVED',
  'NEEDS_UPDATE',
  'ARCHIVED',
] as const;
const LEGAL_BASIS_VALUES = [
  'CONSENT',
  'CONTRACT',
  'LEGAL_OBLIGATION',
  'VITAL_INTERESTS',
  'PUBLIC_INTEREST',
  'LEGITIMATE_INTERESTS',
] as const;

const ROPA_ROUTE = `/[locale]/(app)/[orgId]/privacy/ropa`;

export const saveRopaRecordAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(),
      role: z.enum(ROLE_VALUES).default('CONTROLLER'),
      status: z.enum(STATUS_VALUES).default('DRAFT'),
      activityName: z.string().min(1).max(512),
      controllerName: z.string().max(512).optional().nullable(),
      jointControllerName: z.string().max(512).optional().nullable(),
      representativeName: z.string().max(512).optional().nullable(),
      dpoContact: z.string().max(512).optional().nullable(),
      purpose: z.string().max(4000).optional().nullable(),
      legalBasis: z.enum(LEGAL_BASIS_VALUES).optional().nullable(),
      legalBasisNote: z.string().max(4000).optional().nullable(),
      dataSubjectCategories: z.array(z.string().max(512)).default([]),
      dataCategories: z.array(z.string().max(512)).default([]),
      specialCategories: z.boolean().default(false),
      specialCategoryBasis: z.string().max(4000).optional().nullable(),
      recipientCategories: z.array(z.string().max(512)).default([]),
      processingCategories: z.array(z.string().max(512)).default([]),
      transfersOutsideEea: z.boolean().default(false),
      transferDestinations: z.array(z.string().max(512)).default([]),
      transferMechanism: z.string().max(1000).optional().nullable(),
      transferSafeguards: z.string().max(4000).optional().nullable(),
      retentionPeriod: z.string().max(1000).optional().nullable(),
      technicalMeasures: z.array(z.string().max(512)).default([]),
      organizationalMeasures: z.array(z.string().max(512)).default([]),
      notes: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-ropa-record',
    track: { event: 'save-ropa-record', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const organizationId = session.activeOrganizationId;

    const clean = (v: string | null | undefined) => v?.trim() || null;
    const cleanArray = (v: string[]) =>
      v.map((s) => s.trim()).filter((s) => s.length > 0);

    const data = {
      role: parsedInput.role,
      status: parsedInput.status,
      activityName: parsedInput.activityName.trim(),
      controllerName: clean(parsedInput.controllerName),
      jointControllerName: clean(parsedInput.jointControllerName),
      representativeName: clean(parsedInput.representativeName),
      dpoContact: clean(parsedInput.dpoContact),
      purpose: clean(parsedInput.purpose),
      legalBasis: parsedInput.legalBasis ?? null,
      legalBasisNote: clean(parsedInput.legalBasisNote),
      dataSubjectCategories: cleanArray(parsedInput.dataSubjectCategories),
      dataCategories: cleanArray(parsedInput.dataCategories),
      specialCategories: parsedInput.specialCategories,
      specialCategoryBasis: clean(parsedInput.specialCategoryBasis),
      recipientCategories: cleanArray(parsedInput.recipientCategories),
      processingCategories: cleanArray(parsedInput.processingCategories),
      transfersOutsideEea: parsedInput.transfersOutsideEea,
      transferDestinations: cleanArray(parsedInput.transferDestinations),
      transferMechanism: clean(parsedInput.transferMechanism),
      transferSafeguards: clean(parsedInput.transferSafeguards),
      retentionPeriod: clean(parsedInput.retentionPeriod),
      technicalMeasures: cleanArray(parsedInput.technicalMeasures),
      organizationalMeasures: cleanArray(parsedInput.organizationalMeasures),
      notes: clean(parsedInput.notes),
    };

    if (parsedInput.id) {
      const existing = await db.ropaRecord.findUnique({
        where: { id: parsedInput.id },
        select: { id: true, organizationId: true },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Record not found');
      }
      const updated = await db.ropaRecord.update({
        where: { id: parsedInput.id },
        data,
      });
      revalidatePath(ROPA_ROUTE, 'page');
      return { success: true, id: updated.id, action: 'updated' as const };
    }

    const created = await db.ropaRecord.create({
      data: { ...data, organizationId },
    });
    revalidatePath(ROPA_ROUTE, 'page');
    return { success: true, id: created.id, action: 'created' as const };
  });

export const deleteRopaRecordAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-ropa-record',
    track: { event: 'delete-ropa-record', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }
    const existing = await db.ropaRecord.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, organizationId: true },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Record not found');
    }
    await db.ropaRecord.delete({ where: { id: parsedInput.id } });
    revalidatePath(ROPA_ROUTE, 'page');
    return { success: true };
  });
