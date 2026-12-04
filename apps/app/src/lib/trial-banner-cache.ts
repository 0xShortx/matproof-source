/**
 * Cache tag for the trial banner's Stripe lookup, per organization.
 * Busted by revalidateTrialBannerAction when the user comes back from the
 * Stripe billing portal (?billing=return), so a cancel shows at once even if
 * the customer.subscription.updated webhook never reaches us.
 */
export const trialBannerTag = (organizationId: string) => `trial-banner:${organizationId}`;

/** Query param the API appends to every billing-portal return_url. */
export const BILLING_RETURN_PARAM = 'billing';
export const BILLING_RETURN_VALUE = 'return';

/**
 * Short cache while trialing: the banner text ("We charge X on ...") must flip
 * to "cancelled" soon after a cancel, without one Stripe call per page load.
 */
export const TRIAL_BANNER_REVALIDATE_SECONDS = 60;
