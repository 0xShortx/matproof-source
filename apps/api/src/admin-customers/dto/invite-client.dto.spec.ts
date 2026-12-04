import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { InviteClientDto } from './invite-client.dto';

/**
 * The global ValidationPipe runs with whitelist + forbidNonWhitelisted, so an
 * undecorated property is rejected outright: "property email should not exist".
 * This DTO shipped with no decorators at all, which meant the admin Create &
 * Send Invite button could never create a customer.
 */
function check(payload: Record<string, unknown>) {
  const dto = plainToInstance(InviteClientDto, payload, {
    enableImplicitConversion: false,
  });
  return validateSync(dto, { whitelist: true, forbidNonWhitelisted: true });
}

const VALID = { email: 'ops@acme.test', companyName: 'Acme GmbH' };

describe('InviteClientDto', () => {
  it('accepts the minimum the admin form sends', () => {
    expect(check(VALID)).toHaveLength(0);
  });

  it('accepts every field the form can send', () => {
    expect(
      check({
        ...VALID,
        plan: 'professional',
        monthlyPriceCents: 120000,
        billingEmail: 'billing@acme.test',
        adminNotes: 'Signed 2026-08-11',
        trialDays: 14,
      }),
    ).toHaveLength(0);
  });

  it('rejects a malformed email', () => {
    expect(check({ ...VALID, email: 'not-an-email' }).length).toBeGreaterThan(0);
  });

  it('rejects an unknown plan', () => {
    expect(check({ ...VALID, plan: 'unlimited' }).length).toBeGreaterThan(0);
  });

  it('rejects a trial length that is not a sane number of days', () => {
    expect(check({ ...VALID, trialDays: 0 }).length).toBeGreaterThan(0);
    expect(check({ ...VALID, trialDays: 400 }).length).toBeGreaterThan(0);
  });

  it('allows omitting trialDays, which means no expiry', () => {
    expect(check(VALID)).toHaveLength(0);
  });

  // Every property must carry a decorator, or the pipe rejects the whole request.
  it.each(['email', 'companyName', 'plan', 'monthlyPriceCents', 'billingEmail', 'adminNotes', 'trialDays'])(
    'declares %s so the pipe does not reject it',
    (field) => {
      const payload: Record<string, unknown> = {
        ...VALID,
        plan: 'starter',
        monthlyPriceCents: 1000,
        billingEmail: 'b@acme.test',
        adminNotes: 'x',
        trialDays: 7,
      };
      const errors = check(payload);
      expect(errors.some((e) => e.property === field)).toBe(false);
    },
  );
});
