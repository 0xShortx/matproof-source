export const PRICING_FEATURES = {
  free: [
    '1 compliance framework',
    'Up to 3 team members',
    'Dashboard & gap analysis',
    'View controls & tasks',
    'Community support',
  ],
  starter: [
    '1 compliance framework',
    'Up to 10 team members',
    '10 integrations',
    'Basic evidence automation',
    'Policy templates library',
    'Email support',
  ],
  professional: [
    'Up to 3 frameworks',
    'Up to 50 team members',
    '100 integrations',
    'Advanced evidence automation',
    'AI policy generator',
    'Vendor risk management',
    'Trust center',
    'Priority support',
  ],
  enterprise: [
    'Unlimited frameworks',
    'Unlimited team members',
    'Unlimited integrations + API',
    'Enterprise evidence automation',
    'AI policy generator',
    'Advanced vendor risk & TPRM',
    'Custom trust center',
    'Dedicated success manager',
    'SSO / SAML',
  ],
} as const;

export const PRICING_DEFAULTS = {
  free: {
    monthly: 0,
    yearlyTotal: 0,
  },
  starter: {
    monthly: 480,
    yearlyTotal: 4608, // ~EUR 384/mo
  },
  professional: {
    monthly: 1200,
    yearlyTotal: 11520, // ~EUR 960/mo
  },
  enterprise: {
    monthly: null, // Custom pricing
    yearlyTotal: null,
  },
} as const;

export const PLAN_TYPES = {
  free: 'free',
  starter: 'starter',
  professional: 'professional',
  enterprise: 'enterprise',
} as const;

/** Plan limits for feature gating */
export const PLAN_LIMITS = {
  // 'free' is vestigial: matproof signups land on the trial-as-starter
  // flow, no one buys this tier today. Kept as a defensive default for
  // any record where plan is null/unknown — feature surface is locked.
  free: {
    maxFrameworks: 1,
    maxEmployees: 3,
    maxIntegrations: 0,
    maxQuestionnairesPerMonth: 0,
  },
  starter: {
    maxFrameworks: 1,
    maxEmployees: 10,
    maxIntegrations: 10,
    maxQuestionnairesPerMonth: 5,
  },
  professional: {
    maxFrameworks: 3,
    maxEmployees: 50,
    maxIntegrations: 100,
    maxQuestionnairesPerMonth: 50,
  },
  enterprise: {
    maxFrameworks: Infinity,
    maxEmployees: Infinity,
    maxIntegrations: Infinity,
    maxQuestionnairesPerMonth: Infinity,
  },
} as const;

/** Stripe Price IDs for self-serve checkout (EUR) */
export const STRIPE_PRICE_IDS = {
  starter: {
    monthly: 'price_1T8kJ7CWrEFyGofjrbVa0xze',
    yearly: 'price_1T8kJ8CWrEFyGofjoBJgP38J',
  },
  professional: {
    monthly: 'price_1T8kJACWrEFyGofjYaKb9e8B',
    yearly: 'price_1T8kJCCWrEFyGofjhLK1yDBp',
  },
} as const;

// ---------------------------------------------------------------------------
// Self-serve pricing (plans/2026-10-28_self-onboarding-plan.md, Decisions §2)
//
// New orgs see these prices. The legacy PRICING_DEFAULTS / STRIPE_PRICE_IDS
// above stay as they are: existing subscriptions (legacy customers) keep
// resolving through the legacy price map in the API webhook.
//
// The Stripe price IDs for these tiers are NOT hard-coded. The API reads them
// from env (STRIPE_PRICE_STARTER_SS_MONTHLY, …) — see
// apps/api/src/plan-billing/plan-prices.ts and
// scripts/stripe/create-self-serve-prices.ts.
// ---------------------------------------------------------------------------

export type SelfServePlan = 'starter' | 'professional' | 'enterprise';
export type SelfServeCheckoutPlan = Exclude<SelfServePlan, 'enterprise'>;

/** EUR, whole euros. Yearly = 10 × monthly (two months free). */
export const SELF_SERVE_PRICING = {
  starter: { monthly: 290, yearlyTotal: 2900 },
  professional: { monthly: 690, yearlyTotal: 6900 },
} as const satisfies Record<SelfServeCheckoutPlan, { monthly: number; yearlyTotal: number }>;

/**
 * "Pay what is fair": the customer picks a monthly amount from min to max in
 * steps (whole EUR). min is the list price; suggested is preselected. Mirrors SELF_SERVE_FAIR_PRICE_EUR
 * in apps/api/src/plan-billing/plan-prices.ts (the API checks the range).
 */
export const SELF_SERVE_FAIR_PRICE = {
  starter: { min: 290, max: 490, step: 50, suggested: 390 },
  professional: { min: 690, max: 990, step: 50, suggested: 790 },
} as const satisfies Record<
  SelfServeCheckoutPlan,
  { min: number; max: number; step: number; suggested: number }
>;

/** The amounts a customer can pick for a plan, lowest first. */
export function getFairPriceSteps(plan: SelfServeCheckoutPlan): number[] {
  const { min, max, step } = SELF_SERVE_FAIR_PRICE[plan];
  const steps: number[] = [];
  for (let v = min; v <= max; v += step) steps.push(v);
  return steps;
}

/** Caps that decide which self-serve plan fits a company. */
export const SELF_SERVE_PLAN_RULES = {
  starter: { maxEmployees: 50, maxFrameworks: 1 },
  professional: { maxEmployees: 250, maxFrameworks: 3 },
} as const;

export const ENTERPRISE_CONTACT_URL = 'https://matproof.com/contact';

/**
 * Pick the self-serve plan from company size and framework count.
 *
 *   Starter       ≤ 50 employees  AND 1 framework
 *   Professional  ≤ 250 employees AND ≤ 3 frameworks
 *   Enterprise    anything above (contact sales)
 *
 * An unknown employee count (null/undefined, e.g. an org created before the
 * setup form asked for it) is treated as fitting Starter on size, so the
 * framework count alone decides. A framework count below 1 counts as 1.
 */
export function getSelfServePlan({
  employeeCount,
  frameworkCount,
}: {
  employeeCount: number | null | undefined;
  frameworkCount: number;
}): SelfServePlan {
  const employees =
    typeof employeeCount === 'number' && Number.isFinite(employeeCount) && employeeCount > 0
      ? employeeCount
      : 1;
  const frameworks = Math.max(1, Math.floor(frameworkCount || 0));

  const { starter, professional } = SELF_SERVE_PLAN_RULES;
  if (employees <= starter.maxEmployees && frameworks <= starter.maxFrameworks) {
    return 'starter';
  }
  if (employees <= professional.maxEmployees && frameworks <= professional.maxFrameworks) {
    return 'professional';
  }
  return 'enterprise';
}

/**
 * Parse the setup form's free-text team size ("40", " 12 ") into a positive
 * integer, or null when it is missing or not a number ≥ 1.
 */
export function parseTeamSize(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const n = typeof raw === 'number' ? raw : Number.parseInt(String(raw).trim(), 10);
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.floor(n);
}

/** Amount charged at the end of the trial for a plan + interval, in whole EUR. */
export function getSelfServeChargeAmount(
  plan: SelfServeCheckoutPlan,
  interval: 'monthly' | 'yearly',
  customMonthlyPriceCents?: number | null,
): number {
  if (customMonthlyPriceCents && customMonthlyPriceCents > 0) {
    const monthly = customMonthlyPriceCents / 100;
    return interval === 'yearly' ? monthly * 10 : monthly;
  }
  const p = SELF_SERVE_PRICING[plan];
  return interval === 'yearly' ? p.yearlyTotal : p.monthly;
}

/**
 * Preview of the Stripe trial a checkout will get, for the upgrade page copy.
 * MUST mirror resolveCheckoutTrial in apps/api/src/plan-billing/plan-prices.ts
 * (the API is the source of truth; this only drives the text).
 */
export type TrialPreview =
  | { kind: 'new_trial'; chargeDate: Date }
  | { kind: 'finish_app_trial'; chargeDate: Date }
  | { kind: 'charge_today' };

const MIN_TRIAL_END_LEAD_MS = 48 * 60 * 60 * 1000 + 15 * 60 * 1000;

export function previewCheckoutTrial(input: {
  now: Date;
  trialEndsAt: Date | null;
  hasAccess: boolean;
  hadSubscription: boolean;
}): TrialPreview {
  const { now, trialEndsAt, hasAccess, hadSubscription } = input;
  if (hadSubscription) return { kind: 'charge_today' };
  if (trialEndsAt) {
    return trialEndsAt.getTime() - now.getTime() >= MIN_TRIAL_END_LEAD_MS
      ? { kind: 'finish_app_trial', chargeDate: trialEndsAt }
      : { kind: 'charge_today' };
  }
  if (!hasAccess) {
    return { kind: 'new_trial', chargeDate: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000) };
  }
  return { kind: 'charge_today' };
}
