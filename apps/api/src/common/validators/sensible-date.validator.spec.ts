import { plainToInstance } from 'class-transformer';
import { IsNotEmpty, IsOptional, validate } from 'class-validator';
import { IsSensibleDateString } from './sensible-date.validator';

class OptionalDateDto {
  @IsOptional()
  @IsSensibleDateString()
  fieldworkStart?: string;
}

class RequiredDateDto {
  // @IsNotEmpty is required for a mandatory date. See the test below.
  @IsNotEmpty()
  @IsSensibleDateString()
  detectedAt!: string;
}

/** A required-looking field that forgot @IsNotEmpty. Documents the trap. */
class BareDateDto {
  @IsSensibleDateString()
  detectedAt!: string;
}

/** Mirrors what the global ValidationPipe does: transform, then validate. */
async function check<T extends object>(cls: new () => T, payload: Record<string, unknown>) {
  const instance = plainToInstance(cls, payload);
  const errors = await validate(instance as object);
  return {
    ok: errors.length === 0,
    messages: errors.flatMap((e) => Object.values(e.constraints ?? {})),
    value: instance as Record<string, unknown>,
  };
}

describe('IsSensibleDateString', () => {
  describe('empty string means "no date"', () => {
    // The regression this exists for: an untouched <input type="date"> submits
    // '', and creating an audit plan failed on two OPTIONAL fields with
    // "fieldworkStart must be a valid ISO 8601 date".
    it('accepts an empty string on an optional field', async () => {
      const { ok, messages } = await check(OptionalDateDto, { fieldworkStart: '' });
      expect(messages).toEqual([]);
      expect(ok).toBe(true);
    });

    it('turns the empty string into undefined rather than passing it through', async () => {
      // Services do `new Date(value)`; '' would become Invalid Date.
      const { value } = await check(OptionalDateDto, { fieldworkStart: '' });
      expect(value.fieldworkStart).toBeUndefined();
    });

    it('still rejects an empty string on a field marked @IsNotEmpty', async () => {
      // Absent, not malformed — but still absent, so it must not pass.
      const { ok } = await check(RequiredDateDto, { detectedAt: '' });
      expect(ok).toBe(false);
    });

    it('ALONE it does not make a field required — @IsNotEmpty must be added', async () => {
      // The consequence of mapping '' to undefined: this decorator passes
      // undefined so it composes with @IsOptional, which means it cannot also
      // enforce presence. create-control-test.dto.ts is the one required date
      // field in the API and carries @IsNotEmpty for exactly this reason.
      const { ok } = await check(BareDateDto, { detectedAt: '' });
      expect(ok).toBe(true);
    });
  });

  describe('everything else is unchanged', () => {
    it('accepts a valid ISO date', async () => {
      const { ok } = await check(OptionalDateDto, { fieldworkStart: '2026-09-06' });
      expect(ok).toBe(true);
    });

    it('accepts a full ISO timestamp', async () => {
      const { ok } = await check(OptionalDateDto, {
        fieldworkStart: '2026-09-06T10:30:00.000Z',
      });
      expect(ok).toBe(true);
    });

    it('accepts an absent optional field', async () => {
      const { ok } = await check(OptionalDateDto, {});
      expect(ok).toBe(true);
    });

    it('rejects a malformed date', async () => {
      const { ok } = await check(OptionalDateDto, { fieldworkStart: 'not-a-date' });
      expect(ok).toBe(false);
    });

    it('rejects a date outside the sanity window', async () => {
      // The 3333-03-31 shape a beta customer actually saved before #349.
      const { ok, messages } = await check(OptionalDateDto, { fieldworkStart: '3333-03-31' });
      expect(ok).toBe(false);
      expect(messages.join(' ')).toMatch(/between/i);
    });

    it('rejects a non-string value', async () => {
      const { ok } = await check(OptionalDateDto, { fieldworkStart: 42 });
      expect(ok).toBe(false);
    });
  });
});
