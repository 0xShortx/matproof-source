'use server';

import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { authActionClient } from '../safe-action';
import { organizationLocaleSchema } from '../schema';

export const updateOrganizationLocaleAction = authActionClient
  .inputSchema(organizationLocaleSchema)
  .metadata({
    name: 'update-organization-locale',
    track: {
      event: 'update-organization-locale',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { locale } = parsedInput;
    const { activeOrganizationId } = ctx.session;

    if (!locale) {
      throw new Error('Invalid user input');
    }

    if (!activeOrganizationId) {
      throw new Error('No active organization');
    }

    try {
      await db.$transaction(async () => {
        await db.organization.update({
          where: { id: activeOrganizationId ?? '' },
          data: { locale },
        });
      });

      revalidatePath('/settings');
      revalidateTag(`organization_${activeOrganizationId}`, 'max');

      return {
        success: true,
      };
    } catch (error) {
      console.error(error);
      throw new Error('Failed to update organization locale');
    }
  });
