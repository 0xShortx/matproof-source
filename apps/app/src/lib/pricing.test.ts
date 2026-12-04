import { describe, expect, it } from 'vitest';
import {
  getFairPriceSteps,
  getSelfServeChargeAmount,
  getSelfServePlan,
  parseTeamSize,
  previewCheckoutTrial,
  SELF_SERVE_FAIR_PRICE,
  SELF_SERVE_PRICING,
} from './pricing';

describe('getSelfServePlan', () => {
  it.each([
    [1, 1, 'starter'],
    [50, 1, 'starter'],
    [51, 1, 'professional'],
    [40, 2, 'professional'],
    [250, 3, 'professional'],
    [251, 1, 'enterprise'],
    [10, 4, 'enterprise'],
    [1000, 5, 'enterprise'],
  ] as const)('%i employees, %i frameworks → %s', (employeeCount, frameworkCount, plan) => {
    expect(getSelfServePlan({ employeeCount, frameworkCount })).toBe(plan);
  });

  it('treats an unknown team size as small (framework count decides)', () => {
    expect(getSelfServePlan({ employeeCount: null, frameworkCount: 1 })).toBe('starter');
    expect(getSelfServePlan({ employeeCount: undefined, frameworkCount: 3 })).toBe('professional');
  });

  it('counts zero frameworks as one', () => {
    expect(getSelfServePlan({ employeeCount: 5, frameworkCount: 0 })).toBe('starter');
  });
});

describe('parseTeamSize', () => {
  it('parses the setup form value', () => {
    expect(parseTeamSize('40')).toBe(40);
    expect(parseTeamSize(' 12 ')).toBe(12);
    expect(parseTeamSize(7)).toBe(7);
  });
  it('rejects empty and invalid values', () => {
    expect(parseTeamSize(undefined)).toBeNull();
    expect(parseTeamSize('')).toBeNull();
    expect(parseTeamSize('0')).toBeNull();
    expect(parseTeamSize('abc')).toBeNull();
  });
});

describe('getSelfServeChargeAmount', () => {
  it('uses list prices, yearly = 10 × monthly', () => {
    expect(getSelfServeChargeAmount('starter', 'monthly')).toBe(290);
    expect(getSelfServeChargeAmount('starter', 'yearly')).toBe(2900);
    expect(getSelfServeChargeAmount('professional', 'monthly')).toBe(690);
    expect(getSelfServeChargeAmount('professional', 'yearly')).toBe(6900);
  });
  it('uses the admin custom price when set', () => {
    expect(getSelfServeChargeAmount('professional', 'monthly', 50_000)).toBe(500);
    expect(getSelfServeChargeAmount('professional', 'yearly', 50_000)).toBe(5000);
  });
});

describe('previewCheckoutTrial (mirrors the API rule)', () => {
  const now = new Date('2026-10-28T09:00:00Z');
  it('new self-serve org → 14-day trial', () => {
    const r = previewCheckoutTrial({ now, trialEndsAt: null, hasAccess: false, hadSubscription: false });
    expect(r.kind).toBe('new_trial');
  });
  it('legacy org with ≥48 h left → finishes its app trial', () => {
    const end = new Date(now.getTime() + 5 * 86_400_000);
    expect(previewCheckoutTrial({ now, trialEndsAt: end, hasAccess: true, hadSubscription: false })).toEqual({
      kind: 'finish_app_trial',
      chargeDate: end,
    });
  });
  it('had a subscription → charge today', () => {
    expect(
      previewCheckoutTrial({ now, trialEndsAt: null, hasAccess: false, hadSubscription: true }).kind,
    ).toBe('charge_today');
  });
});

describe('getFairPriceSteps (pay what is fair)', () => {
  it('lists the amounts from the list price up to the cap in €50 steps', () => {
    expect(getFairPriceSteps('starter')).toEqual([290, 340, 390, 440, 490]);
    expect(getFairPriceSteps('professional')).toEqual([690, 740, 790, 840, 890, 940, 990]);
  });

  it('suggests an amount that is one of the steps', () => {
    expect(getFairPriceSteps('starter')).toContain(SELF_SERVE_FAIR_PRICE.starter.suggested);
    expect(getFairPriceSteps('professional')).toContain(SELF_SERVE_FAIR_PRICE.professional.suggested);
  });

  it('starts at the self-serve list price', () => {
    expect(SELF_SERVE_FAIR_PRICE.starter.min).toBe(SELF_SERVE_PRICING.starter.monthly);
    expect(SELF_SERVE_FAIR_PRICE.professional.min).toBe(SELF_SERVE_PRICING.professional.monthly);
  });

  it('charges 10 × the chosen monthly amount for yearly', () => {
    expect(getSelfServeChargeAmount('starter', 'yearly', 39_000)).toBe(3900);
    expect(getSelfServeChargeAmount('starter', 'monthly', 39_000)).toBe(390);
  });
});
