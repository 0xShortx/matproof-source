'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  planId: z.string().min(1, 'Plan ID is required'),
  title: z.string().min(1, 'Title is required').max(500),
  description: z.string().optional(),
  area: z.string().min(1, 'Area is required'),
  conclusion: z.string().optional(),
  reference: z.string().optional(),
});

export const createWorkpaperAction = authActionClient
  .metadata({ name: 'create-workpaper' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const { planId, ...data } = parsedInput;
    const res = await serverApi.post(`/v1/audit-programs/plans/${planId}/workpapers`, data);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
