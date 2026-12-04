'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  planId: z.string().min(1, 'Plan ID is required'),
  memberId: z.string().min(1, 'Member is required'),
  role: z.enum(['lead_auditor', 'field_auditor', 'reviewer']),
  area: z.string().optional(),
  notes: z.string().optional(),
});

export const addAuditorAssignmentAction = authActionClient
  .metadata({ name: 'add-auditor-assignment' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const { planId, ...data } = parsedInput;
    const res = await serverApi.post(`/v1/audit-programs/plans/${planId}/assignments`, data);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
