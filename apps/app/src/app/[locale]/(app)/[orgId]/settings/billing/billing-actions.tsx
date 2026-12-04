'use client';

import { api } from '@/lib/api-client';
import { Button } from '@matproof/ui';
import { useState } from 'react';

type Product = 'compliance' | 'pentest';

interface BillingActionsProps {
  orgId: string;
  // 'cancel' opens the Stripe Portal pre-routed to the cancellation step
  // (subscription_cancel flow) for the org's main subscription.
  action: 'subscribe' | 'portal' | 'cancel';
  product: Product;
  label?: string;
  variant?: 'default' | 'outline' | 'destructive';
  size?: 'default' | 'sm';
}

const BASE_PATHS: Record<Product, string> = {
  compliance: '/v1/plan-billing',
  pentest: '/v1/pentest-billing',
};

export function BillingActions({
  orgId,
  action,
  product,
  label,
  variant,
  size,
}: BillingActionsProps) {
  const [isLoading, setIsLoading] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    try {
      const billingUrl = `${window.location.origin}${window.location.pathname}`;
      const basePath = BASE_PATHS[product];

      if (action === 'subscribe') {
        const res = await api.post<{ url: string }>(
          `${basePath}/subscribe`,
          {
            successUrl: `${billingUrl}?${product}_success=true`,
            cancelUrl: billingUrl,
          },
          orgId,
        );
        if (res.data?.url) {
          window.location.href = res.data.url;
          return;
        }
        throw new Error(res.error ?? 'Failed to create checkout session');
      }

      if (action === 'portal' || action === 'cancel') {
        const res = await api.post<{ url: string }>(
          `${basePath}/portal`,
          {
            returnUrl: billingUrl,
            ...(action === 'cancel' ? { flow: 'cancel' } : {}),
          },
          orgId,
        );
        if (res.data?.url) {
          window.location.href = res.data.url;
          return;
        }
        throw new Error(res.error ?? 'Failed to create portal session');
      }
    } catch (error) {
      console.error('Billing action failed:', error);
      setIsLoading(false);
    }
  };

  const defaultVariant: 'default' | 'outline' | 'destructive' =
    action === 'subscribe' ? 'default' : action === 'cancel' ? 'destructive' : 'outline';

  return (
    <Button
      type="button"
      variant={variant ?? defaultVariant}
      size={size}
      onClick={handleClick}
      disabled={isLoading}
      loading={isLoading}
    >
      {label ??
        (action === 'subscribe'
          ? 'Subscribe'
          : action === 'cancel'
            ? 'Cancel subscription'
            : 'Manage payment method')}
    </Button>
  );
}
