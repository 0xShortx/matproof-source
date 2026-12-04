'use server';

import { researchVendor } from '@/trigger/tasks/scrape/research';
import { tasks } from '@trigger.dev/sdk';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { authActionClientWithoutOrg } from './safe-action';

export const researchVendorAction = authActionClientWithoutOrg
  .inputSchema(
    z.object({
      website: z.string().url({ message: 'Invalid URL format' }),
    }),
  )
  .metadata({
    name: 'research-vendor',
  })
  .action(async ({ parsedInput: { website } }) => {
    try {
      const idempotencyKey = createHash('sha256')
        .update(`research-vendor:${website}`)
        .digest('hex');
      const handle = await tasks.trigger<typeof researchVendor>(
        'research-vendor',
        { website },
        { idempotencyKey, idempotencyKeyTTL: '5m' },
      );

      return {
        success: true,
        handle,
      };
    } catch (error) {
      console.error('Error in researchVendorAction:', error);

      return {
        success: false,
        error: {
          message: error instanceof Error ? error.message : 'An unexpected error occurred.',
        },
      };
    }
  });
