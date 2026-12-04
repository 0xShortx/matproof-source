'use server';

import { serverApi } from '@/lib/api-server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { authActionClient } from '../safe-action';

const schema = z.object({
  organizationId: z.string(),
});

export const cancelClosureAction = authActionClient
  .metadata({
    name: 'cancel-closure',
    track: { event: 'close-account-cancelled', channel: 'server' },
  })
  .inputSchema(schema)
  .action(async ({ parsedInput }) => {
    const { organizationId } = parsedInput;
    const res = await serverApi.post<{ success: true }>(
      '/v1/plan-billing/close/cancel',
      {},
      organizationId,
    );
    if (res.error) {
      return { success: false as const, error: res.error };
    }
    revalidatePath(`/${organizationId}/settings/billing`);
    return { success: true as const };
  });
