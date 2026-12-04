import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
  isDateString,
} from 'class-validator';
import { Transform } from 'class-transformer';
import {
  isSensibleDate,
  isOrderedRange,
  SENSIBLE_DATE_MESSAGE,
  MIN_SENSIBLE_YEAR,
  MAX_SENSIBLE_YEAR,
} from '@matproof/utils/dates';

/**
 * `@IsDateString()` plus the sanity window from `@matproof/utils/dates`.
 *
 * Drop-in replacement. It accepts everything `@IsDateString()` accepts and then
 * rejects the years no audit, contract or release ever happens in. Written
 * because production held an audit plan running from 3333-03-31 to 4444-04-04:
 * a well-formed ISO date that class-validator was right to accept and that we
 * were wrong to store.
 *
 * Null and undefined pass, so it composes with `@IsOptional()` exactly as
 * `@IsDateString()` does.
 */
@ValidatorConstraint({ name: 'isSensibleDateString', async: false })
export class IsSensibleDateStringConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (value === null || value === undefined) return true;
    if (typeof value !== 'string') return false;
    if (!isDateString(value)) return false;
    return isSensibleDate(value);
  }

  defaultMessage(args: ValidationArguments): string {
    const value = args.value;
    if (typeof value === 'string' && isDateString(value)) {
      // Format was fine, so say the useful thing rather than "must be a date".
      return `${args.property} must be between ${MIN_SENSIBLE_YEAR} and ${MAX_SENSIBLE_YEAR}`;
    }
    return `${args.property} must be a valid ISO 8601 date. ${SENSIBLE_DATE_MESSAGE}`;
  }
}

/**
 * Validates a date string, and treats an empty string as "no date".
 *
 * The empty-string transform is not cosmetic. An untouched `<input type="date">`
 * submits `''`, and every client-side optional date schema in the app lets it
 * through — `isSensibleDateOrEmpty()` allows `''` explicitly. The validator
 * below passes null and undefined but sees `''` as a malformed ISO string, so
 * two sides that both believed the field was optional disagreed about what
 * empty looks like.
 *
 * The visible result: creating an audit plan failed with
 * "fieldworkStart must be a valid ISO 8601 date" when the user left two
 * *optional* fields blank. Found on staging 2026-09-06. The same shape reached
 * 56 fields across 31 DTOs, so it is fixed here rather than at 12 call sites.
 *
 * `''` becomes `undefined` before validation runs, which is what `@IsOptional()`
 * already expects. Requires `transform: true` on the ValidationPipe — set
 * globally in main.ts.
 */
export function IsSensibleDateString(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    // Runs before validation: an empty string is an absent date, not a bad one.
    Transform(({ value }: { value: unknown }) => (value === '' ? undefined : value))(
      object,
      propertyName,
    );

    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsSensibleDateStringConstraint,
    });
  };
}

/**
 * Rejects an end date that falls before the start date it belongs to.
 *
 * Pass the sibling property name: `@IsNotBefore('startDate')` on `endDate`.
 * A missing value on either side passes, because a half-filled range is
 * incomplete rather than contradictory, and the field's own `@IsOptional()`
 * already decides whether that is allowed.
 *
 * On a PATCH the sibling is often absent from the payload even though a value
 * exists in the database. This constraint only sees the payload, so it cannot
 * catch that case. The service layer owns it; see the note in the audit plan
 * update path.
 */
@ValidatorConstraint({ name: 'isNotBefore', async: false })
export class IsNotBeforeConstraint implements ValidatorConstraintInterface {
  validate(value: unknown, args: ValidationArguments): boolean {
    const [siblingProperty] = args.constraints as [string];
    const start = (args.object as Record<string, unknown>)[siblingProperty];
    if (typeof start !== 'string' && !(start instanceof Date)) return true;
    if (typeof value !== 'string' && !(value instanceof Date)) return true;
    return isOrderedRange(start, value);
  }

  defaultMessage(args: ValidationArguments): string {
    const [siblingProperty] = args.constraints as [string];
    return `${args.property} cannot be before ${siblingProperty}`;
  }
}

export function IsNotBefore(
  siblingProperty: string,
  validationOptions?: ValidationOptions,
) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [siblingProperty],
      validator: IsNotBeforeConstraint,
    });
  };
}
