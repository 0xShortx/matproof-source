import { describe, expect, it } from 'vitest';
import {
  isSensibleDate,
  isSensibleDateOrEmpty,
  isOrderedRange,
  MIN_SENSIBLE_YEAR,
  MAX_SENSIBLE_YEAR,
} from '@matproof/utils/dates';
import { optionalDateString, withDateOrder, AUDIT_PLAN_DATE_RULES } from './dates';
import { z } from 'zod';

describe('isSensibleDate', () => {
  it('accepts an ordinary date', () => {
    expect(isSensibleDate('2026-03-15')).toBe(true);
  });

  it('rejects the year that reached production', () => {
    // Cyberfy's audit plan ran 3333-03-31 to 4444-04-04. Both are valid ISO.
    expect(isSensibleDate('3333-03-31')).toBe(false);
    expect(isSensibleDate('4444-04-04')).toBe(false);
    expect(isSensibleDate('4111-03-31')).toBe(false);
  });

  it('rejects a year before the window', () => {
    expect(isSensibleDate('1889-01-01')).toBe(false);
  });

  it('includes both bounds', () => {
    expect(isSensibleDate(`${MIN_SENSIBLE_YEAR}-01-01`)).toBe(true);
    expect(isSensibleDate(`${MAX_SENSIBLE_YEAR}-12-31`)).toBe(true);
    expect(isSensibleDate(`${MIN_SENSIBLE_YEAR - 1}-12-31`)).toBe(false);
    expect(isSensibleDate(`${MAX_SENSIBLE_YEAR + 1}-01-01`)).toBe(false);
  });

  it('reads the bound in UTC, so a timezone cannot move it', () => {
    // Parsed as UTC midnight. getFullYear() in a UTC-5 browser would say 2050
    // for this and 2049 for the 1st of January, which would make the same
    // value pass in the form and fail in the API.
    expect(isSensibleDate(`${MAX_SENSIBLE_YEAR}-12-31T00:00:00.000Z`)).toBe(true);
    expect(isSensibleDate(`${MAX_SENSIBLE_YEAR + 1}-01-01T00:00:00.000Z`)).toBe(false);
  });

  it('rejects a string that is not a date at all', () => {
    expect(isSensibleDate('not a date')).toBe(false);
  });

  it('treats absent as acceptable only in the OrEmpty variant', () => {
    expect(isSensibleDateOrEmpty('')).toBe(true);
    expect(isSensibleDateOrEmpty(null)).toBe(true);
    expect(isSensibleDateOrEmpty(undefined)).toBe(true);
    expect(isSensibleDateOrEmpty('3333-03-31')).toBe(false);
  });
});

describe('isOrderedRange', () => {
  it('accepts an end after its start', () => {
    expect(isOrderedRange('2026-01-01', '2026-06-30')).toBe(true);
  });

  it('accepts a single-day range', () => {
    expect(isOrderedRange('2026-01-01', '2026-01-01')).toBe(true);
  });

  it('rejects an end before its start', () => {
    expect(isOrderedRange('2026-06-30', '2026-01-01')).toBe(false);
  });

  it('leaves a half-filled range alone', () => {
    expect(isOrderedRange('2026-01-01', null)).toBe(true);
    expect(isOrderedRange(undefined, '2026-01-01')).toBe(true);
    expect(isOrderedRange('', '')).toBe(true);
  });
});

describe('optionalDateString', () => {
  const schema = z.object({ when: optionalDateString() });

  it('accepts an empty field', () => {
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ when: '' }).success).toBe(true);
  });

  it('rejects the year 3333 with a readable message', () => {
    const result = schema.safeParse({ when: '3333-03-31' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain(String(MAX_SENSIBLE_YEAR));
    }
  });
});

describe('withDateOrder on an audit plan', () => {
  const schema = withDateOrder(
    z.object({
      startDate: optionalDateString(),
      endDate: optionalDateString(),
      fieldworkStart: optionalDateString(),
      fieldworkEnd: optionalDateString(),
    }),
    AUDIT_PLAN_DATE_RULES,
  );

  it('accepts a plan in the right order', () => {
    expect(
      schema.safeParse({
        startDate: '2027-01-01',
        endDate: '2027-12-31',
        fieldworkStart: '2027-03-01',
        fieldworkEnd: '2027-03-14',
      }).success,
    ).toBe(true);
  });

  it('reports a reversed range on the end field', () => {
    const result = schema.safeParse({ startDate: '2027-12-31', endDate: '2027-01-01' });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['endDate']);
      expect(result.error.issues[0]?.message).toContain('cannot be before');
    }
  });

  it('checks the fieldwork pair independently of the plan pair', () => {
    const result = schema.safeParse({
      startDate: '2027-01-01',
      endDate: '2027-12-31',
      fieldworkStart: '2027-03-14',
      fieldworkEnd: '2027-03-01',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues[0]?.path).toEqual(['fieldworkEnd']);
    }
  });

  it('rejects the exact plan that was found in production', () => {
    const result = schema.safeParse({
      startDate: '3333-03-31',
      endDate: '4444-04-04',
      fieldworkStart: '3333-03-31',
      fieldworkEnd: '4111-03-31',
    });
    expect(result.success).toBe(false);
  });
});
