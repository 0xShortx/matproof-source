'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  reportId: z.string().min(1, 'Report ID is required'),
});

export const generateAuditReportAction = authActionClient
  .metadata({ name: 'generate-audit-report' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const res = await serverApi.post(`/v1/audit-reports/${parsedInput.reportId}/generate`);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
