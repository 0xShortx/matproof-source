'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';

const schema = z.object({
  title: z.string().min(1, 'Title is required').max(300),
  type: z
    .enum([
      'soc2_type1',
      'soc2_type2',
      'iso27001',
      'iso42001',
      'iso9001',
      'dora',
      'nis2',
      'gdpr',
      'hipaa',
      'pci_dss',
      'bafin_marisk',
      'nen_7510',
      'custom',
    ])
    .default('dora'),
  auditPlanId: z.string().optional(),
  auditPeriodStart: z.string().optional(),
  auditPeriodEnd: z.string().optional(),
  executiveSummary: z.string().optional(),
  scope: z.string().optional(),
  methodology: z.string().optional(),
});

export const createAuditReportAction = authActionClient
  .metadata({ name: 'create-audit-report' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const res = await serverApi.post('/v1/audit-reports', parsedInput);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
