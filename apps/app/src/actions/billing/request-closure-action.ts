'use server';

import { serverApi } from '@/lib/api-server';
import { z } from 'zod';
import { authActionClient } from '../safe-action';

const schema = z.object({
  organizationId: z.string(),
  // Belt-and-braces: client must echo the literal "close" before we will
  // schedule the deletion. UI gates this; the API enforces it too.
  confirmation: z.literal('close'),
  returnUrl: z.string().url(),
});

export const requestClosureAction = authActionClient
  .metadata({
    name: 'request-closure',
    track: { event: 'close-account-requested', channel: 'server' },
  })
  .inputSchema(schema)
  .action(async ({ parsedInput }) => {
    const { organizationId, confirmation, returnUrl } = parsedInput;
    const res = await serverApi.post<{ url: string; scheduledFor: string }>(
      '/v1/plan-billing/close/request',
      { confirmation, returnUrl },
      organizationId,
    );
    if (res.error) {
      return { success: false as const, error: res.error };
    }
    return { success: true as const, url: res.data?.url, scheduledFor: res.data?.scheduledFor };
  });
