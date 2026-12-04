import { assertNotDemoOrganization } from '@/lib/demo-guard';
import { db } from '@db/server';

export const UPGRADE_REQUIRED_CODE = 'UPGRADE_REQUIRED';

export class UpgradeRequiredError extends Error {
  readonly code = UPGRADE_REQUIRED_CODE;
  constructor(message = 'This action requires an active subscription.') {
    super(message);
    this.name = 'UpgradeRequiredError';
  }
}

/**
 * Server-side guard for paid actions. Throws UpgradeRequiredError if the
 * organization has no card on file. Client should catch by name/code and
 * surface the upgrade modal.
 *
 * Pair with <UpgradeGate> on the UI side — UpgradeGate is the primary UX, this
 * is the backstop in case the gate is bypassed (URL hit directly, race, etc).
 */
export async function requirePaidAction(organizationId: string): Promise<void> {
  // Demo sandboxes never unlock paid actions (and must not reach checkout).
  await assertNotDemoOrganization(organizationId);

  const billing = await db.organizationBilling.findUnique({
    where: { organizationId },
    select: { cardCollected: true },
  });

  if (!billing?.cardCollected) {
    throw new UpgradeRequiredError();
  }
}

export function isUpgradeRequiredError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  if (error instanceof UpgradeRequiredError) return true;
  return 'code' in error && (error as { code: unknown }).code === UPGRADE_REQUIRED_CODE;
}
