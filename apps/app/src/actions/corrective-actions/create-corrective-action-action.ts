'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  findingId: z.string().min(1, 'Finding is required'),
  title: z.string().min(1, 'Title is required').max(300),
  description: z.string().optional(),
  priority: z.enum(['urgent', 'high', 'medium', 'low']).default('medium'),
  rootCause: z.string().optional(),
  plannedAction: z.string().min(1, 'Planned action is required'),
  dueDate: z.string().optional(),
  assigneeId: z.string().optional(),
});

export const createCorrectiveActionAction = authActionClient
  .metadata({ name: 'create-corrective-action' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const res = await serverApi.post('/v1/corrective-actions', parsedInput);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
