import { z } from 'zod';
import {
  isSensibleDateOrEmpty,
  isOrderedRange,
  endBeforeStartMessage,
  SENSIBLE_DATE_MESSAGE,
} from '@matproof/utils/dates';

/**
 * Zod side of the shared date window. The API enforces the same rule through
 * `@IsSensibleDateString()`; both read their bounds from `@matproof/utils/dates`
 * so the form and the server cannot drift apart.
 *
 * Use this instead of `z.string().optional()` for anything a human types into a
 * date field. `z.string()` accepted `3333-03-31` and that reached production.
 */
export const optionalDateString = () =>
  z.string().optional().refine(isSensibleDateOrEmpty, { message: SENSIBLE_DATE_MESSAGE });

/** Same, but the field is required. */
export const requiredDateString = (requiredMessage = 'A date is required') =>
  z
    .string()
    .min(1, requiredMessage)
    .refine(isSensibleDateOrEmpty, { message: SENSIBLE_DATE_MESSAGE });

/** One start/end pair to check, with the labels shown to the user. */
export interface DateRangeRule {
  start: string;
  end: string;
  startLabel: string;
  endLabel: string;
}

/**
 * Attaches "end cannot be before start" to a schema for one or more pairs.
 *
 * The issue is reported on the **end** field, because that is the one the user
 * most likely mistyped and the one their cursor was last in. A pair with either
 * side empty is left alone: half a range is incomplete, not contradictory.
 */
export function withDateOrder<T extends z.ZodTypeAny>(schema: T, rules: DateRangeRule[]) {
  return schema.superRefine((value: unknown, ctx: z.RefinementCtx) => {
    const data = value as Record<string, unknown>;
    for (const rule of rules) {
      const start = data[rule.start];
      const end = data[rule.end];
      if (typeof start !== 'string' || typeof end !== 'string') continue;
      if (!start || !end) continue;
      if (!isOrderedRange(start, end)) {
        ctx.addIssue({
          code: 'custom',
          path: [rule.end],
          message: endBeforeStartMessage(rule.endLabel, rule.startLabel),
        });
      }
    }
  });
}

/** The four pairs an audit plan carries. Shared by the form and the action. */
export const AUDIT_PLAN_DATE_RULES: DateRangeRule[] = [
  { start: 'startDate', end: 'endDate', startLabel: 'Start date', endLabel: 'End date' },
  {
    start: 'fieldworkStart',
    end: 'fieldworkEnd',
    startLabel: 'Fieldwork start',
    endLabel: 'Fieldwork end',
  },
];
