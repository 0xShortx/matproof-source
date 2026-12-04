/**
 * Compliance plan price catalogue + trial rules for plan billing.
 *
 * Two generations of Stripe prices live side by side:
 *
 *  - LEGACY: €480 / €1,200 (and the older USD-era IDs). Hard-coded because
 *    existing subscriptions (legacy customers) must keep resolving to the
 *    right plan forever. Never remove an ID from this map.
 *  - SELF-SERVE: €290 / €690 (yearly = 10 × monthly). IDs come from env so
 *    staging (test mode) and prod (live mode) can differ:
 *      STRIPE_PRICE_STARTER_SS_MONTHLY,      STRIPE_PRICE_STARTER_SS_YEARLY,
 *      STRIPE_PRICE_PROFESSIONAL_SS_MONTHLY, STRIPE_PRICE_PROFESSIONAL_SS_YEARLY
 *    Create them with scripts/stripe/create-self-serve-prices.ts.
 *
 * Every compliance checkout created by PlanBillingService also stamps
 * `productType: 'compliance'` + `plan` on the subscription metadata, so
 * custom (admin override) prices and future prices are recognised by both
 * webhooks without another code change.
 */

export type PlanKey = 'starter' | 'professional';
export type IntervalKey = 'monthly' | 'yearly';
export type ResolvedPlan = 'starter' | 'professional' | 'enterprise';

/** Legacy price IDs — keep forever, existing subscribers depend on them. */
export const LEGACY_PRICE_IDS: Record<PlanKey, Record<IntervalKey, string>> = {
  starter: {
    monthly: 'price_1T8kJ7CWrEFyGofjrbVa0xze',
    yearly: 'price_1T8kJ8CWrEFyGofjoBJgP38J',
  },
  professional: {
    monthly: 'price_1T8kJACWrEFyGofjYaKb9e8B',
    yearly: 'price_1T8kJCCWrEFyGofjhLK1yDBp',
  },
};

/** Every legacy main-plan price → plan (incl. the pre-EUR IDs). */
export const LEGACY_MAIN_PLAN_PRICES: Record<string, PlanKey> = {
  price_1T8kJ7CWrEFyGofjrbVa0xze: 'starter',
  price_1T8kJ8CWrEFyGofjoBJgP38J: 'starter',
  price_1T8kJACWrEFyGofjYaKb9e8B: 'professional',
  price_1T8kJCCWrEFyGofjhLK1yDBp: 'professional',
  price_1T8gy8CWrEFyGofjiNQqjcwM: 'starter',
  price_1T8gy8CWrEFyGofjHTa5KRDI: 'starter',
  price_1T8gyLCWrEFyGofjYQEM8xpa: 'professional',
  price_1T8gyLCWrEFyGofjWIOaRiCG: 'professional',
};

export const SELF_SERVE_PRICE_ENV: Record<PlanKey, Record<IntervalKey, string>> = {
  starter: {
    monthly: 'STRIPE_PRICE_STARTER_SS_MONTHLY',
    yearly: 'STRIPE_PRICE_STARTER_SS_YEARLY',
  },
  professional: {
    monthly: 'STRIPE_PRICE_PROFESSIONAL_SS_MONTHLY',
    yearly: 'STRIPE_PRICE_PROFESSIONAL_SS_YEARLY',
  },
};

/** Self-serve list prices in cents (EUR). Mirrors SELF_SERVE_PRICING in apps/app/src/lib/pricing.ts. */
export const SELF_SERVE_PRICE_CENTS: Record<PlanKey, Record<IntervalKey, number>> = {
  starter: { monthly: 29_000, yearly: 290_000 },
  professional: { monthly: 69_000, yearly: 690_000 },
};

/**
 * "Pay what is fair" range per plan, whole EUR per month. The customer picks
 * a monthly amount from min to max in steps; min is the list price above.
 * Yearly = 10 × the chosen monthly amount. Mirrors SELF_SERVE_FAIR_PRICE in
 * apps/app/src/lib/pricing.ts.
 */
export const SELF_SERVE_FAIR_PRICE_EUR: Record<PlanKey, { min: number; max: number; step: number }> = {
  starter: { min: 290, max: 490, step: 50 },
  professional: { min: 690, max: 990, step: 50 },
};

/**
 * Validate the customer's chosen monthly amount (whole EUR).
 * Returns the monthly amount in cents when it is above the list price,
 * null when nothing was chosen or the list price was chosen (the list
 * price ID is used then), and 'invalid' when it is outside the range or
 * not on a step.
 */
export function resolveFairMonthlyCents(
  plan: PlanKey,
  chosenMonthlyEur: number | null | undefined,
): number | null | 'invalid' {
  if (chosenMonthlyEur === null || chosenMonthlyEur === undefined) return null;
  const { min, max, step } = SELF_SERVE_FAIR_PRICE_EUR[plan];
  if (!Number.isInteger(chosenMonthlyEur)) return 'invalid';
  if (chosenMonthlyEur < min || chosenMonthlyEur > max) return 'invalid';
  if ((chosenMonthlyEur - min) % step !== 0) return 'invalid';
  return chosenMonthlyEur === min ? null : chosenMonthlyEur * 100;
}

/**
 * Stripe lookup_key of a self-serve price. Shared with
 * scripts/stripe/create-self-serve-prices.ts so the script and the runtime
 * fallback in PlanBillingService find the same price.
 */
export function selfServeLookupKey(plan: PlanKey, interval: IntervalKey): string {
  return `matproof_ss_${plan}_${interval}_eur_v1`;
}

export function getSelfServePriceId(
  plan: PlanKey,
  interval: IntervalKey,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  const value = env[SELF_SERVE_PRICE_ENV[plan][interval]]?.trim();
  return value ? value : null;
}

/** Self-serve price ID → plan, built from env at call time. */
export function getSelfServePriceMap(env: NodeJS.ProcessEnv = process.env): Record<string, PlanKey> {
  const map: Record<string, PlanKey> = {};
  for (const plan of Object.keys(SELF_SERVE_PRICE_ENV) as PlanKey[]) {
    for (const interval of ['monthly', 'yearly'] as IntervalKey[]) {
      const id = getSelfServePriceId(plan, interval, env);
      if (id) map[id] = plan;
    }
  }
  return map;
}

type MetadataLike = Record<string, string> | null | undefined;

/**
 * True when a subscription is a compliance (main plan) subscription:
 * a legacy price, a self-serve price, or a checkout we stamped with
 * `productType: 'compliance'` (covers admin custom prices).
 * Pentest subscriptions return false.
 */
export function isCompliancePlanSubscription(
  priceId: string | null | undefined,
  metadata?: MetadataLike,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (metadata?.productType === 'pentest') return false;
  if (metadata?.productType === 'compliance') return true;
  if (!priceId) return false;
  return priceId in LEGACY_MAIN_PLAN_PRICES || priceId in getSelfServePriceMap(env);
}

/** Price ID (or subscription metadata) → plan. Defaults to starter. */
export function resolveCompliancePlan(
  priceId: string | null | undefined,
  metadata?: MetadataLike,
  env: NodeJS.ProcessEnv = process.env,
): ResolvedPlan {
  if (priceId) {
    const fromLegacy = LEGACY_MAIN_PLAN_PRICES[priceId];
    if (fromLegacy) return fromLegacy;
    const fromSelfServe = getSelfServePriceMap(env)[priceId];
    if (fromSelfServe) return fromSelfServe;
  }
  const metaPlan = metadata?.plan;
  if (metaPlan === 'starter' || metaPlan === 'professional' || metaPlan === 'enterprise') {
    return metaPlan;
  }
  return 'starter';
}

// ---------------------------------------------------------------------------
// One trial only (plan §5a + Decisions §3)
// ---------------------------------------------------------------------------

export const SELF_SERVE_TRIAL_DAYS = 14;
/** Stripe Checkout rejects a trial_end less than 48 h ahead. Keep a margin. */
export const MIN_TRIAL_END_LEAD_MS = 48 * 60 * 60 * 1000 + 15 * 60 * 1000;

export type CheckoutTrial =
  | { kind: 'trial_period_days'; days: number }
  | { kind: 'trial_end'; trialEnd: Date }
  | { kind: 'none'; reason: 'had_subscription' | 'app_trial_over' | 'not_eligible' };

/**
 * Decide the Stripe trial for a compliance checkout. Never a second trial.
 *
 *  1. Org ever had a compliance subscription → no trial.
 *  2. Org has an app-side trial end (legacy no-card trial, or a mirrored
 *     Stripe trial) → finish THAT trial: trial_end = trialEndsAt when it is
 *     ≥ 48 h ahead, otherwise no trial (charge today).
 *  3. New self-serve org (no trialEndsAt, never had access) → 14-day
 *     card-upfront trial.
 *  4. Anything else (e.g. manually provisioned org with access but no trial)
 *     → no trial.
 */
export function resolveCheckoutTrial(input: {
  now: Date;
  trialEndsAt: Date | null;
  hasAccess: boolean;
  hadSubscription: boolean;
}): CheckoutTrial {
  const { now, trialEndsAt, hasAccess, hadSubscription } = input;

  if (hadSubscription) return { kind: 'none', reason: 'had_subscription' };

  if (trialEndsAt) {
    if (trialEndsAt.getTime() - now.getTime() >= MIN_TRIAL_END_LEAD_MS) {
      return { kind: 'trial_end', trialEnd: trialEndsAt };
    }
    return { kind: 'none', reason: 'app_trial_over' };
  }

  if (!hasAccess) return { kind: 'trial_period_days', days: SELF_SERVE_TRIAL_DAYS };

  return { kind: 'none', reason: 'not_eligible' };
}
