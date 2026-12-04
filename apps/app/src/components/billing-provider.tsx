'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export interface BillingState {
  cardCollected: boolean;
  plan: string;
  trialEndsAt: Date | null;
  organizationId: string;
  locale: string;
  /**
   * True when the org has an active PentestSubscription (Sentinel). Pentest
   * customers pay via Stripe through the PentestSubscription record, which
   * does NOT set OrganizationBilling.cardCollected — so without this flag,
   * paid Sentinel customers would falsely trip the UpgradeGate every time
   * they try to start a scan or connect their GitHub repo.
   */
  hasActivePentestSubscription: boolean;
  /** Personal demo sandbox (Organization.isDemo): paid actions show the demo CTA instead. */
  isDemo?: boolean;
}

interface BillingContextValue extends BillingState {
  upgradeRequired: boolean;
  isUpgradeModalOpen: boolean;
  openUpgradeModal: (reason?: string) => void;
  closeUpgradeModal: () => void;
  upgradeReason: string | null;
}

const BillingContext = createContext<BillingContextValue | null>(null);

interface BillingProviderProps extends BillingState {
  children: React.ReactNode;
}

export function BillingProvider({ children, ...state }: BillingProviderProps) {
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [upgradeReason, setUpgradeReason] = useState<string | null>(null);

  const openUpgradeModal = useCallback((reason?: string) => {
    setUpgradeReason(reason ?? null);
    setIsUpgradeModalOpen(true);
  }, []);

  const closeUpgradeModal = useCallback(() => {
    setIsUpgradeModalOpen(false);
  }, []);

  const value = useMemo<BillingContextValue>(
    () => ({
      ...state,
      // Bypass the upgrade gate for already-paid customers. The previous check
      // (!cardCollected) was too narrow — it blocked enterprise customers
      // (admin-provisioned, no Stripe card on file) and pentest-only customers
      // (paid via PentestSubscription, which doesn't write to
      // OrganizationBilling.cardCollected). Both classes should be able to
      // run scans, invite team members, etc. without seeing the modal.
      upgradeRequired:
        !state.cardCollected &&
        state.plan !== 'enterprise' &&
        !state.hasActivePentestSubscription,
      isUpgradeModalOpen,
      openUpgradeModal,
      closeUpgradeModal,
      upgradeReason,
    }),
    [state, isUpgradeModalOpen, openUpgradeModal, closeUpgradeModal, upgradeReason],
  );

  return <BillingContext.Provider value={value}>{children}</BillingContext.Provider>;
}

export function useBilling(): BillingContextValue {
  const ctx = useContext(BillingContext);
  if (!ctx) {
    throw new Error('useBilling must be used within a BillingProvider');
  }
  return ctx;
}
