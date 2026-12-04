import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';
import { getLastInventory, getLastInventoryAt } from '../../main/store';

/**
 * Lightweight check that reports whether the installed-apps inventory has
 * been collected yet and how many apps it contains. The actual app list
 * is shipped on the top-level CheckInRequest.installedApps field — this
 * check is just a status pulse so the API knows when inventory was last
 * gathered, and the framework-coverage UI has a row to attach evidence to.
 *
 * Always passes (informational). The "vulnerableAppsCount === 0" pass
 * criterion is computed server-side after the NVD CVE matcher runs.
 */
export class MacOSInstalledAppsCheck implements ComplianceCheck {
  checkType = 'installed_apps' as const;
  displayName = 'Installed apps inventory';

  async run(): Promise<CheckResult> {
    const inventory = getLastInventory();
    const collectedAt = getLastInventoryAt();

    const count = inventory?.length ?? 0;
    const message =
      collectedAt === null
        ? 'Inventory has not been collected yet'
        : `Inventory collected (${count} apps) at ${collectedAt}`;

    return {
      checkType: this.checkType,
      passed: true,
      details: {
        method: 'system_profiler SPApplicationsDataType',
        raw: JSON.stringify({ count, collectedAt }),
        message,
      },
      checkedAt: new Date().toISOString(),
    };
  }
}
