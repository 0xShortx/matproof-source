import { TRUST_FRAMEWORKS } from '@matproof/utils/trust-frameworks';

/**
 * Builds the frameworks a buyer sees on the PUBLIC trust page (no access
 * request yet). Pure, unit tested in public-portal-info.spec.ts.
 *
 * Shows exactly the frameworks the owner switched on (Trust > Portal
 * settings), with their status. A portal with every switch off shows none:
 * that can be the owner's choice. New portals get their switches turned on
 * from the org's frameworks when the owner first enables the portal
 * (trust-portal-switch.ts in apps/app).
 */

export type PublicFrameworkStatus = 'started' | 'in_progress' | 'compliant';

export interface PublicFramework {
  key: string;
  label: string;
  enabled: boolean;
  status: PublicFrameworkStatus;
}

const VALID_STATUS = new Set<PublicFrameworkStatus>(['started', 'in_progress', 'compliant']);

function statusOf(trust: Record<string, unknown>, field: string): PublicFrameworkStatus {
  const value = trust[field];
  return VALID_STATUS.has(value as PublicFrameworkStatus)
    ? (value as PublicFrameworkStatus)
    : 'started';
}

export function buildPublicFrameworks(trust: Record<string, unknown>): PublicFramework[] {
  return TRUST_FRAMEWORKS.filter((f) => trust[f.toggle] === true).map((f) => ({
    key: f.key,
    label: f.label,
    enabled: true,
    status: statusOf(trust, f.statusField),
  }));
}
