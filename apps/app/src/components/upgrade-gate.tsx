'use client';

import { cloneElement, isValidElement, type MouseEvent, type ReactElement } from 'react';
import { useBilling } from './billing-provider';
import { openDemoBlockedDialog } from './demo-banner';

interface UpgradeGateProps {
  /**
   * Reason shown in the upgrade modal. Be specific:
   * "Exporting reports requires an active subscription."
   */
  reason?: string;
  /**
   * If false, the gate is bypassed (action runs normally). Use to short-circuit
   * for users who already have access via other means (e.g. enterprise).
   */
  enabled?: boolean;
  /**
   * A single clickable child (Button, link, etc). The gate wraps its onClick.
   * If billing is OK, the original onClick fires. If not, the upgrade modal opens.
   */
  children: ReactElement<{ onClick?: (e: MouseEvent) => void; disabled?: boolean }>;
}

/**
 * Wraps a clickable element. When the org has no card on file, clicking opens
 * the upgrade modal instead of running the original onClick.
 *
 * Use for "value-creation" actions: report exports, scan triggers, team invites,
 * integration connects. Do NOT use for read-only or editing UI — those should
 * stay free during trial to build sunk-cost commitment.
 */
export function UpgradeGate({ reason, enabled = true, children }: UpgradeGateProps) {
  const { upgradeRequired, openUpgradeModal, isDemo } = useBilling();

  if (!isValidElement(children)) {
    return children;
  }

  // Demo sandbox: never send a visitor to checkout for a sample company.
  if (isDemo) {
    return cloneElement(children, {
      onClick: (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        openDemoBlockedDialog(reason);
      },
      disabled: children.props.disabled,
    });
  }

  if (!enabled || !upgradeRequired) {
    return children;
  }

  const originalOnClick = children.props.onClick;

  return cloneElement(children, {
    onClick: (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      openUpgradeModal(reason);
    },
    // Don't actually disable — clicking should still open the modal so the
    // user understands why the action didn't happen. Visually unchanged.
    disabled: children.props.disabled,
  });
}
