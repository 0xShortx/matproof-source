'use server';

import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';
import { getAllRegisterVendors } from '../data/queries';

export const exportRegisterAction = authActionClient
  .inputSchema(z.object({}))
  .metadata({
    name: 'export-register',
    track: {
      event: 'export-register',
      channel: 'server',
    },
  })
  .action(async ({ ctx }) => {
    const { session } = ctx;

    if (!session.activeOrganizationId) {
      throw new Error('No active organization');
    }

    const vendors = await getAllRegisterVendors(session.activeOrganizationId);

    return { vendors };
  });
