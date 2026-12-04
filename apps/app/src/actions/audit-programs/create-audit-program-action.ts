'use server';

import type { ActionResponse } from '@/types/actions';
import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  name: z.string().min(1, 'Name is required').max(200),
  description: z.string().optional(),
  year: z.number().int().min(2020).max(2100),
  frequency: z.enum(['annual', 'semi_annual', 'quarterly', 'one_time']).default('annual'),
  frameworkId: z.string().optional(),
});

export const createAuditProgramAction = authActionClient
  .metadata({ name: 'create-audit-program' })
  .schema(schema)
  .action(async ({ parsedInput, ctx }) => {
    const res = await serverApi.post('/v1/audit-programs', parsedInput);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
