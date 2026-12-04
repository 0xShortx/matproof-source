import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';
import { getLastInventory, getLastInventoryAt } from '../../main/store';

/**
 * Windows analogue of MacOSInstalledAppsCheck — a status pulse reporting
 * whether the installed-apps inventory has been collected and how many apps
 * it holds. The actual list rides CheckInRequest.installedApps; this check
 * gives the API a last-collected timestamp + a framework-evidence row.
 *
 * Always passes (informational). Vulnerability pass/fail is computed
 * server-side by the NVD CVE matcher.
 */
export class WindowsInstalledAppsCheck implements ComplianceCheck {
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
        method: 'registry uninstall hives (HKLM/HKCU)',
        raw: JSON.stringify({ count, collectedAt }),
        message,
      },
      checkedAt: new Date().toISOString(),
    };
  }
}
