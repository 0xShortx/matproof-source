'use server';

import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { authActionClient } from '../safe-action';
import { organizationLeiCodeSchema } from '../schema';

/**
 * Sets the organization's own LEI.
 *
 * BaFin and ENISA incident reports name the financial entity that files. Until
 * this field existed, `generateBaFinReport` had no organization LEI to use and
 * sent the related vendor's instead — the wrong legal person on every major
 * incident report with a vendor attached. See F-019.
 */
export const updateOrganizationLeiCodeAction = authActionClient
  .inputSchema(organizationLeiCodeSchema)
  .metadata({
    name: 'update-organization-lei-code',
    track: {
      event: 'update-organization-lei-code',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { leiCode } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!activeOrganizationId) {
      throw new Error('No active organization');
    }

    try {
      await db.organization.update({
        where: { id: activeOrganizationId },
        // An empty string clears the field rather than storing "".
        data: { leiCode: leiCode ? leiCode : null },
      });

      revalidatePath('/settings');
      revalidateTag(`organization_${activeOrganizationId}`, 'max');

      return { success: true };
    } catch (error) {
      console.error(error);
      throw new Error('Failed to update organization LEI');
    }
  });
