'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';

/**
 * Create or update an Informationsverbund — the BSI scope unit for an
 * ISMS audit. Customers group their Assets into one or more Information-
 * verbünde to answer BaFin's "what's in your ISMS scope?" question.
 */
export const saveInformationDomainAction = authActionClient
  .inputSchema(
    z.object({
      id: z.string().optional(),
      code: z.string().min(1).max(64),
      name: z.string().min(1).max(256),
      description: z.string().max(4000).optional().nullable(),
    }),
  )
  .metadata({
    name: 'save-information-domain',
    track: { event: 'save-information-domain', channel: 'server' },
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
    };

    if (parsedInput.id) {
      const existing = await db.informationDomain.findUnique({
        where: { id: parsedInput.id },
        select: { id: true, organizationId: true },
      });
      if (!existing || existing.organizationId !== organizationId) {
        throw new Error('Informationsverbund not found');
      }
      const updated = await db.informationDomain.update({
        where: { id: parsedInput.id },
        data,
      });
      revalidatePath(`/[locale]/(app)/[orgId]/information-domains`, 'page');
      return { success: true, id: updated.id, action: 'updated' as const };
    }

    const created = await db.informationDomain.create({
      data: { ...data, organizationId },
    });
    revalidatePath(`/[locale]/(app)/[orgId]/information-domains`, 'page');
    return { success: true, id: created.id, action: 'created' as const };
  });

/**
 * Delete an Informationsverbund. Cascading is set NULL on Asset.information_domain_id
 * (Prisma default for optional FK), so assets become "unassigned" rather than deleted.
 */
export const deleteInformationDomainAction = authActionClient
  .inputSchema(z.object({ id: z.string().min(1) }))
  .metadata({
    name: 'delete-information-domain',
    track: { event: 'delete-information-domain', channel: 'server' },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { session } = ctx;
    if (!session?.activeOrganizationId) {
      throw new Error('No active organization');
    }

    const existing = await db.informationDomain.findUnique({
      where: { id: parsedInput.id },
      select: { id: true, organizationId: true },
    });
    if (!existing || existing.organizationId !== session.activeOrganizationId) {
      throw new Error('Informationsverbund not found');
    }

    await db.informationDomain.delete({ where: { id: parsedInput.id } });
    revalidatePath(`/[locale]/(app)/[orgId]/information-domains`, 'page');
    return { success: true };
  });
