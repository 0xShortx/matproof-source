'use client';

import { revalidateTrialBannerAction } from '@/actions/billing/revalidate-trial-banner';
import { BILLING_RETURN_PARAM, BILLING_RETURN_VALUE } from '@/lib/trial-banner-cache';
import { useRouter } from '@/i18n/navigation';
import { useEffect, useRef } from 'react';

/**
 * The API appends ?billing=return to every Stripe billing-portal return_url.
 * On that landing: drop the param, bust the trial-banner cache, refresh once.
 * So a cancel in the portal shows in the banner without waiting for the cache
 * or for a Stripe webhook.
 */
export function BillingReturnRefresher({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get(BILLING_RETURN_PARAM) !== BILLING_RETURN_VALUE) return;
    done.current = true;

    url.searchParams.delete(BILLING_RETURN_PARAM);
    window.history.replaceState(window.history.state, '', url.toString());

    revalidateTrialBannerAction(organizationId)
      .then((ok) => {
        if (ok) router.refresh();
      })
      .catch(() => {
        // Banner falls back to its 60 s cache.
      });
  }, [organizationId, router]);

  return null;
}
