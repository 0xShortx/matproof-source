'use server';

import { env } from '@/env.mjs';
import { serverApi } from '@/lib/api-server';
import { headers } from 'next/headers';

async function getOrgBillingUrl(orgId: string): Promise<string> {
  const requestHeaders = await headers();
  const host = requestHeaders.get('host') ?? '';
  const proto = host.startsWith('localhost') ? 'http' : 'https';
  const origin = env.NEXT_PUBLIC_BETTER_AUTH_URL ?? `${proto}://${host}`;
  return `${origin}/${orgId}/settings/billing`;
}

export async function getSubscriptionStatus(orgId: string) {
  return serverApi.get('/v1/pentest-billing/status', orgId);
}

export async function createCheckoutSession(orgId: string) {
  const billingUrl = await getOrgBillingUrl(orgId);
  return serverApi.post('/v1/pentest-billing/subscribe', {
    successUrl: `${billingUrl}?success=true&session_id={CHECKOUT_SESSION_ID}`,
    cancelUrl: billingUrl,
  }, orgId);
}

export async function handleCheckoutSuccess(sessionId: string, orgId: string) {
  return serverApi.post('/v1/pentest-billing/handle-success', {
    sessionId,
  }, orgId);
}

export async function createBillingPortalSession(orgId: string) {
  const returnUrl = await getOrgBillingUrl(orgId);
  return serverApi.post('/v1/pentest-billing/portal', {
    returnUrl,
  }, orgId);
}
