/**
 * Mark a Stripe billing-portal return_url so the app knows the user comes back
 * from the portal: apps/app BillingReturnRefresher then busts the trial-banner
 * cache. The banner must not depend on a customer.subscription.updated webhook.
 */
export function withBillingReturnParam(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.set('billing', 'return');
  return parsed.toString();
}
