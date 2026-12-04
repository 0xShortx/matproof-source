import {
  getSelfServePriceId,
  isCompliancePlanSubscription,
  LEGACY_MAIN_PLAN_PRICES,
  MIN_TRIAL_END_LEAD_MS,
  resolveCheckoutTrial,
  resolveCompliancePlan,
  resolveFairMonthlyCents,
  SELF_SERVE_TRIAL_DAYS,
} from './plan-prices';

const NOW = new Date('2026-10-28T09:00:00Z');
const inHours = (h: number) => new Date(NOW.getTime() + h * 60 * 60 * 1000);

const ENV = {
  STRIPE_PRICE_STARTER_SS_MONTHLY: 'price_ss_starter_m',
  STRIPE_PRICE_STARTER_SS_YEARLY: 'price_ss_starter_y',
  STRIPE_PRICE_PROFESSIONAL_SS_MONTHLY: 'price_ss_pro_m',
  STRIPE_PRICE_PROFESSIONAL_SS_YEARLY: 'price_ss_pro_y',
} as unknown as NodeJS.ProcessEnv;

describe('resolveCheckoutTrial (one trial only)', () => {
  it('gives a new self-serve org (no access, no trial, no sub) a 14-day card trial', () => {
    expect(
      resolveCheckoutTrial({ now: NOW, trialEndsAt: null, hasAccess: false, hadSubscription: false }),
    ).toEqual({ kind: 'trial_period_days', days: SELF_SERVE_TRIAL_DAYS });
  });

  it('finishes a legacy app trial instead of adding a second one', () => {
    const end = inHours(5 * 24);
    expect(
      resolveCheckoutTrial({ now: NOW, trialEndsAt: end, hasAccess: true, hadSubscription: false }),
    ).toEqual({ kind: 'trial_end', trialEnd: end });
  });

  it('charges today when the legacy trial ends in less than 48 h (Stripe minimum)', () => {
    expect(
      resolveCheckoutTrial({ now: NOW, trialEndsAt: inHours(47), hasAccess: true, hadSubscription: false }),
    ).toEqual({ kind: 'none', reason: 'app_trial_over' });
    expect(
      resolveCheckoutTrial({
        now: NOW,
        trialEndsAt: new Date(NOW.getTime() + MIN_TRIAL_END_LEAD_MS - 1),
        hasAccess: true,
        hadSubscription: false,
      }).kind,
    ).toBe('none');
  });

  it('charges today when the legacy trial already expired', () => {
    expect(
      resolveCheckoutTrial({ now: NOW, trialEndsAt: inHours(-24), hasAccess: true, hadSubscription: false }),
    ).toEqual({ kind: 'none', reason: 'app_trial_over' });
  });

  it('never gives a second trial to an org that already had a subscription', () => {
    for (const trialEndsAt of [null, inHours(10 * 24), inHours(-24)]) {
      for (const hasAccess of [true, false]) {
        expect(
          resolveCheckoutTrial({ now: NOW, trialEndsAt, hasAccess, hadSubscription: true }),
        ).toEqual({ kind: 'none', reason: 'had_subscription' });
      }
    }
  });

  it('gives no trial to a manually provisioned org with access but no trial date', () => {
    expect(
      resolveCheckoutTrial({ now: NOW, trialEndsAt: null, hasAccess: true, hadSubscription: false }),
    ).toEqual({ kind: 'none', reason: 'not_eligible' });
  });
});

describe('compliance plan price catalogue', () => {
  it('keeps every legacy price resolving (existing subscribers)', () => {
    for (const [priceId, plan] of Object.entries(LEGACY_MAIN_PLAN_PRICES)) {
      expect(isCompliancePlanSubscription(priceId, null, {} as NodeJS.ProcessEnv)).toBe(true);
      expect(resolveCompliancePlan(priceId, null, {} as NodeJS.ProcessEnv)).toBe(plan);
    }
    expect(Object.keys(LEGACY_MAIN_PLAN_PRICES)).toHaveLength(8);
  });

  it('reads self-serve price IDs from env', () => {
    expect(getSelfServePriceId('starter', 'monthly', ENV)).toBe('price_ss_starter_m');
    expect(getSelfServePriceId('professional', 'yearly', ENV)).toBe('price_ss_pro_y');
    expect(getSelfServePriceId('starter', 'monthly', {} as NodeJS.ProcessEnv)).toBeNull();
    expect(resolveCompliancePlan('price_ss_pro_m', null, ENV)).toBe('professional');
    expect(isCompliancePlanSubscription('price_ss_starter_y', null, ENV)).toBe(true);
  });

  it('recognises custom (admin override) prices by subscription metadata', () => {
    const meta = { productType: 'compliance', plan: 'professional' };
    expect(isCompliancePlanSubscription('price_custom_123', meta, ENV)).toBe(true);
    expect(resolveCompliancePlan('price_custom_123', meta, ENV)).toBe('professional');
  });

  it('does not treat pentest prices as the compliance plan', () => {
    expect(isCompliancePlanSubscription('price_pentest_x', null, ENV)).toBe(false);
    expect(isCompliancePlanSubscription('price_pentest_x', { productType: 'pentest' }, ENV)).toBe(false);
  });
});

describe('resolveFairMonthlyCents (pay what is fair)', () => {
  it('uses the list price when nothing or the minimum is chosen', () => {
    expect(resolveFairMonthlyCents('starter', undefined)).toBeNull();
    expect(resolveFairMonthlyCents('starter', null)).toBeNull();
    expect(resolveFairMonthlyCents('starter', 290)).toBeNull();
    expect(resolveFairMonthlyCents('professional', 690)).toBeNull();
  });

  it('returns cents for an amount inside the range on a step', () => {
    expect(resolveFairMonthlyCents('starter', 390)).toBe(39_000);
    expect(resolveFairMonthlyCents('starter', 490)).toBe(49_000);
    expect(resolveFairMonthlyCents('professional', 990)).toBe(99_000);
  });

  it('rejects amounts outside the range, off a step, or not whole euros', () => {
    expect(resolveFairMonthlyCents('starter', 240)).toBe('invalid');
    expect(resolveFairMonthlyCents('starter', 540)).toBe('invalid');
    expect(resolveFairMonthlyCents('starter', 300)).toBe('invalid');
    expect(resolveFairMonthlyCents('starter', 340.5)).toBe('invalid');
    expect(resolveFairMonthlyCents('professional', 490)).toBe('invalid');
    expect(resolveFairMonthlyCents('professional', 1040)).toBe('invalid');
  });
});
