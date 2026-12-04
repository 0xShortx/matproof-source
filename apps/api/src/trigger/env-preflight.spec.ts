import { EMAIL_ENV, REDIS_ENV, missingEnv, preflightError } from './env-preflight';

// The env of Trigger.dev prod on 22.11.2026: Resend key set, no sender, no Redis.
const PROD_2026_11_22 = {
  RESEND_API_KEY: 're_x',
  DATABASE_URL: 'postgres://x',
};

const FULL = {
  RESEND_API_KEY: 're_x',
  RESEND_FROM_DEFAULT: 'Matproof <hello@mail.matproof.com>',
  UPSTASH_REDIS_REST_URL: 'https://x.upstash.io',
  UPSTASH_REDIS_REST_TOKEN: 'tok',
};

describe('missingEnv', () => {
  it('lists the variables the prod Trigger env lacked', () => {
    expect(missingEnv([...REDIS_ENV, ...EMAIL_ENV], PROD_2026_11_22)).toEqual([
      'UPSTASH_REDIS_REST_URL',
      'UPSTASH_REDIS_REST_TOKEN',
      'RESEND_FROM_DEFAULT',
    ]);
  });

  it('treats a blank value as missing', () => {
    expect(missingEnv(EMAIL_ENV, { ...FULL, RESEND_FROM_DEFAULT: '  ' })).toEqual([
      'RESEND_FROM_DEFAULT',
    ]);
  });

  it('returns nothing when all is set', () => {
    expect(missingEnv([...REDIS_ENV, ...EMAIL_ENV], FULL)).toEqual([]);
  });
});

describe('preflightError', () => {
  it('names the task and the missing variables', () => {
    expect(preflightError('checkout-abandoned', EMAIL_ENV, PROD_2026_11_22)).toBe(
      'checkout-abandoned: missing env in this Trigger.dev environment: RESEND_FROM_DEFAULT. No email was sent.',
    );
  });

  it('is null when the env is complete', () => {
    expect(preflightError('onboarding-email-schedule', [...REDIS_ENV, ...EMAIL_ENV], FULL)).toBeNull();
  });
});
