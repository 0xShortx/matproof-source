'use server';

import { serverApi } from '@/lib/server-api-client';
import { authActionClient } from '@/actions/safe-action';
import { z } from 'zod';
import { optionalDateString, withDateOrder, AUDIT_PLAN_DATE_RULES } from '@/lib/schemas/dates';

const schema = withDateOrder(
  z.object({
    programId: z.string().min(1),
    name: z.string().min(1, 'Name is required').max(200),
    description: z.string().optional(),
    auditType: z
      .enum([
        'stage_1_documentation',
        'stage_2_certification',
        'surveillance_year_1',
        'surveillance_year_2',
        'recertification',
        'internal',
        'readiness',
        'custom',
      ])
      .optional(),
    scope: z.string().optional(),
    objectives: z.string().optional(),
    methodology: z.string().optional(),
    startDate: optionalDateString(),
    endDate: optionalDateString(),
    fieldworkStart: optionalDateString(),
    fieldworkEnd: optionalDateString(),
  }),
  AUDIT_PLAN_DATE_RULES,
);

export const createAuditPlanAction = authActionClient
  .metadata({ name: 'create-audit-plan' })
  .schema(schema)
  .action(async ({ parsedInput }) => {
    const { programId, ...data } = parsedInput;

    // Drop empty optional dates before they reach the API.
    //
    // The two sides disagree about what "no date" looks like. Client-side
    // `optionalDateString()` accepts '' (isSensibleDateOrEmpty allows it), but
    // the API's @IsSensibleDateString passes only null and undefined and
    // rejects '' as a malformed ISO string. An untouched date input submits '',
    // so leaving Fieldwork Start and End blank — both optional — failed the
    // whole request with "must be a valid ISO 8601 date".
    //
    // Fixed here rather than in optionalDateString(): update-control-action
    // deliberately reads '' as "clear this date", so a global transform would
    // remove the only way to clear a control's review date.
    const DATE_FIELDS = ['startDate', 'endDate', 'fieldworkStart', 'fieldworkEnd'] as const;
    const payload: Record<string, unknown> = { ...data };
    for (const field of DATE_FIELDS) {
      if (payload[field] === '') delete payload[field];
    }

    const res = await serverApi.post(`/v1/audit-programs/${programId}/plans`, payload);
    if (res.error) {
      throw new Error(res.error);
    }
    return res.data;
  });
