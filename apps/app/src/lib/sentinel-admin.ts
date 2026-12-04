// Thin client for Sentinel's admin endpoints (budget cap management).
// Used by the stripe-pentest webhook to set per-tenant budget caps that
// match the tier the customer just subscribed to.
//
// Fire-and-forget: the webhook must return 200 to Stripe within ~10s. If
// Sentinel is down or returns an error, we log it and move on — the
// subscription still succeeds; the budget just stays at Sentinel's default
// until someone retries (or the customer hits cap and complains).

import { env } from '@/env.mjs';

/**
 * Budget caps per tier. Derived from: scan cost ~€24 (Opus 4.7 full run) or
 * ~€14 (after Sonnet split 2026-04-19). Caps include 25-40% headroom for
 * expensive targets (large repos, long-running ZAP scans).
 */
export const TIER_BUDGETS = {
  starter: 100, // Starter = 3 runs × ~€24 = €72 → cap at $100 = ~€90
  growth: 350, // Growth = 10 runs × ~€24 = €240 → cap at $350 = ~€320 (1.35× headroom)
} as const;

/**
 * Monthly scan quota included in each subscription tier. Excess scans are
 * billed via STRIPE_PENTEST_OVERAGE_PRICE_ID (€149 each). Keep in sync with
 * the pricing copy on matproof.com/pricing and the upgrade page.
 */
export const QUOTA_BY_TIER = {
  starter: 3,
  growth: 10,
} as const;

export type PentestTier = keyof typeof TIER_BUDGETS;

/**
 * Determine tier from Stripe price ID. Returns null for unknown prices
 * (e.g. single-run one-offs, overage line items) — caller skips cap update.
 */
export function tierFromPriceId(priceId: string): PentestTier | null {
  if (priceId === env.STRIPE_PENTEST_SUBSCRIPTION_PRICE_ID) return 'starter';
  if (priceId === env.STRIPE_PENTEST_GROWTH_PRICE_ID) return 'growth';
  return null;
}

export async function setTenantBudgetCap(
  tenantId: string,
  capUsd: number,
): Promise<void> {
  const baseUrl = env.SENTINEL_API_BASE_URL;
  const secret = env.SENTINEL_SHARED_SECRET;
  if (!baseUrl || !secret) {
    console.warn('[sentinel-admin] SENTINEL_API_BASE_URL or SENTINEL_SHARED_SECRET not configured, skipping budget cap update');
    return;
  }

  const res = await fetch(`${baseUrl}/v1/admin/budget`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({ tenantId, capUsd }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Sentinel admin responded ${res.status}: ${body.slice(0, 200)}`);
  }
}
