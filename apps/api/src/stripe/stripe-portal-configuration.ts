import { Logger } from '@nestjs/common';
import type Stripe from 'stripe';

/**
 * The Stripe account (Vantar Group LLC) is shared with other products. Its
 * DEFAULT customer portal configuration shows "Vantar Group LLC" and is used
 * by them, so Matproof must not change it. Matproof portal sessions use their
 * own configuration instead, tagged `metadata.product = 'matproof'`.
 *
 * Lookup order:
 *   1. env STRIPE_PORTAL_CONFIGURATION_ID
 *   2. an active configuration with metadata.product === 'matproof'
 *   3. create one (settings copied from the default, verified 21.11.2026)
 * The id is cached in memory per process. A restart finds the created
 * configuration again in step 2, so no Redis cache is needed.
 */

export const MATPROOF_PORTAL_METADATA_PRODUCT = 'matproof';

export const MATPROOF_PORTAL_CONFIGURATION_PARAMS: Stripe.BillingPortal.ConfigurationCreateParams = {
  business_profile: {
    headline: 'Matproof billing',
    privacy_policy_url: 'https://matproof.com/privacy',
    terms_of_service_url: 'https://matproof.com/terms',
  },
  default_return_url: 'https://app.matproof.com',
  features: {
    customer_update: {
      enabled: true,
      allowed_updates: ['name', 'email', 'address', 'tax_id'],
    },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    // Required by the flow_data type subscription_cancel (cancel deep link).
    subscription_cancel: {
      enabled: true,
      mode: 'at_period_end',
      proration_behavior: 'none',
      cancellation_reason: {
        enabled: true,
        options: ['too_expensive', 'missing_features', 'switched_service', 'unused', 'other'],
      },
    },
    subscription_update: { enabled: false },
  },
  metadata: { product: MATPROOF_PORTAL_METADATA_PRODUCT },
};

const logger = new Logger('StripePortalConfiguration');

let cachedId: string | null = null;
let inFlight: Promise<string> | null = null;

/** Test hook: clears the in-memory cache. */
export function resetMatproofPortalConfigurationCache(): void {
  cachedId = null;
  inFlight = null;
}

async function findTaggedConfiguration(stripe: Stripe): Promise<string | null> {
  let startingAfter: string | undefined;
  // Bounded: an account has few portal configurations.
  for (let page = 0; page < 10; page++) {
    const list = await stripe.billingPortal.configurations.list({
      active: true,
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    const match = list.data.find(
      (config) => config.metadata?.product === MATPROOF_PORTAL_METADATA_PRODUCT,
    );
    if (match) return match.id;
    if (!list.has_more || list.data.length === 0) return null;
    startingAfter = list.data[list.data.length - 1].id;
  }
  return null;
}

export async function getMatproofPortalConfigurationId(stripe: Stripe): Promise<string> {
  const fromEnv = process.env.STRIPE_PORTAL_CONFIGURATION_ID?.trim();
  if (fromEnv) return fromEnv;
  if (cachedId) return cachedId;

  // One lookup at a time per process, so two first calls do not create two
  // configurations.
  if (!inFlight) {
    inFlight = (async () => {
      const existing = await findTaggedConfiguration(stripe);
      if (existing) return existing;
      const created = await stripe.billingPortal.configurations.create(
        MATPROOF_PORTAL_CONFIGURATION_PARAMS,
      );
      logger.log(`Created Matproof billing portal configuration ${created.id}`);
      return created.id;
    })();
  }

  try {
    cachedId = await inFlight;
    return cachedId;
  } finally {
    inFlight = null;
  }
}

/**
 * Never blocks billing or cancel: on any error, returns {} so the session
 * uses the account default portal (the old behaviour) and logs a warning.
 */
export async function matproofPortalConfigurationParam(
  stripe: Stripe,
): Promise<{ configuration?: string }> {
  try {
    return { configuration: await getMatproofPortalConfigurationId(stripe) };
  } catch (error) {
    logger.warn(
      `Matproof portal configuration unavailable, using the account default: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return {};
  }
}

/**
 * Creates a customer portal session with the Matproof configuration. If
 * Stripe rejects the session with that configuration, it retries once
 * without it (account default), so billing and cancel are never blocked.
 */
export async function createMatproofPortalSession(
  stripe: Stripe,
  params: Stripe.BillingPortal.SessionCreateParams,
): Promise<Stripe.BillingPortal.Session> {
  const config = await matproofPortalConfigurationParam(stripe);
  if (!config.configuration) return stripe.billingPortal.sessions.create(params);
  try {
    return await stripe.billingPortal.sessions.create({ ...params, ...config });
  } catch (error) {
    // The cached id may point at a deleted or deactivated configuration.
    // Forget it so the next call looks it up again.
    if (cachedId === config.configuration) cachedId = null;
    logger.warn(
      `Portal session with configuration ${config.configuration} failed, retrying with the account default: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
    return stripe.billingPortal.sessions.create(params);
  }
}
