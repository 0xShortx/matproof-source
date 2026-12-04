/**
 * One window for every user-entered date in the product.
 *
 * A compliance record carrying the year 3333 is worse than an empty field,
 * because it looks deliberate. Production carried exactly that until
 * 2026-08-25, when a beta customer's audit plan was found running from
 * 3333-03-31 to 4444-04-04, with fieldwork ending 4111-03-31.
 *
 * Nothing caught it. `@IsDateString()` accepts it, `z.string()` accepts it and
 * the native `<input type="date">` accepts any four digit year. All three are
 * correct: `3333-03-31` is a well-formed ISO date. It is just not a date any
 * audit happens on.
 *
 * The window is deliberately fixed rather than relative to today. A relative
 * bound ("today plus 20 years") drifts between the browser clock and the server
 * clock, so the same value can pass in the form and fail in the API. A constant
 * cannot disagree with itself.
 */

/** Earliest year we accept. Before this, it is a typo, not a record. */
export const MIN_SENSIBLE_YEAR = 1990;

/** Latest year we accept. Beyond this, it is a typo, not a plan. */
export const MAX_SENSIBLE_YEAR = 2050;

export const SENSIBLE_DATE_MESSAGE = `Enter a date between ${MIN_SENSIBLE_YEAR} and ${MAX_SENSIBLE_YEAR}.`;

/** `<input type="date">` clamps the picker to these. Typing is still checked. */
export const MIN_SENSIBLE_DATE_INPUT = `${MIN_SENSIBLE_YEAR}-01-01`;
export const MAX_SENSIBLE_DATE_INPUT = `${MAX_SENSIBLE_YEAR}-12-31`;

/**
 * True when `value` is a real calendar date inside the window.
 *
 * Accepts a date-only string (`2026-03-15`), a full ISO timestamp, or anything
 * else `Date` can parse. Empty and null are **not** handled here: a missing
 * date is a question for the field's own optionality, not for this function.
 */
export function isSensibleDate(value: string | Date): boolean {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  // getUTCFullYear, not getFullYear. A date-only string parses as UTC midnight,
  // so a browser behind UTC would read 2050-12-31 back as 2050 and one ahead
  // would read it as 2051. The bound must not depend on where the user sits.
  const year = date.getUTCFullYear();
  return year >= MIN_SENSIBLE_YEAR && year <= MAX_SENSIBLE_YEAR;
}

/** `isSensibleDate`, but an absent value passes. For optional fields. */
export function isSensibleDateOrEmpty(value: string | Date | null | undefined): boolean {
  if (value === null || value === undefined || value === '') return true;
  return isSensibleDate(value);
}

/**
 * True when `end` is on or after `start`.
 *
 * A missing bound passes: a plan with only a start date is incomplete, not
 * contradictory. Equal dates pass, because a one-day audit is a real thing.
 */
export function isOrderedRange(
  start: string | Date | null | undefined,
  end: string | Date | null | undefined,
): boolean {
  if (!start || !end) return true;
  const from = start instanceof Date ? start : new Date(start);
  const to = end instanceof Date ? end : new Date(end);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return true; // not our error
  return to.getTime() >= from.getTime();
}

export function endBeforeStartMessage(endLabel: string, startLabel: string): string {
  return `${endLabel} cannot be before ${startLabel}.`;
}
