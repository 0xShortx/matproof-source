'use server';

import { authActionClient } from '@/actions/safe-action';
import { db } from '@db/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { updateRegisterFieldsSchema } from './schema';

export const updateRegisterFieldsAction = authActionClient
  .inputSchema(updateRegisterFieldsSchema)
  .metadata({
    name: 'update-register-fields',
    track: {
      event: 'update-register-fields',
      channel: 'server',
    },
  })
  .action(async ({ parsedInput, ctx }) => {
    const { id, ...data } = parsedInput;
    const { session } = ctx;

    if (!session.activeOrganizationId) {
      throw new Error('Invalid user input');
    }

    try {
      await db.vendor.update({
        where: {
          id,
          organizationId: session.activeOrganizationId,
        },
        data,
      });

      revalidatePath(`/${session.activeOrganizationId}/vendors`);
      revalidatePath(`/${session.activeOrganizationId}/vendors/register`);
      revalidatePath(`/${session.activeOrganizationId}/vendors/${id}`);
      revalidateTag('vendors', 'max');

      return { success: true };
    } catch (error) {
      console.error('Error updating register fields:', error);
      return { success: false };
    }
  });
