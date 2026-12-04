import { execSync } from 'node:child_process';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

const MAX_PATCH_AGE_DAYS = 30;

/**
 * Checks how recently macOS security updates were installed.
 *
 * Maps to: ISO 27001 A.8.8 (Management of technical vulnerabilities),
 * SOC 2 CC7.1, PCI DSS 6.3.3, DORA Art.9, NIS2 Art.21.
 *
 * macOS doesn't expose a clean "last security update" timestamp, so we
 * read the install-history plist (`softwareupdate --history` or the
 * canonical `InstallHistory.plist`) and find the most recent entry
 * whose name suggests a system update. Anything within 30 days passes.
 */
export class MacOSOsPatchFreshnessCheck implements ComplianceCheck {
  checkType = 'os_patch_freshness' as const;
  displayName = 'OS Patch Freshness';

  async run(): Promise<CheckResult> {
    try {
      // softwareupdate --history --all returns rows like:
      //   Name                Version    Date
      //   macOS Sonoma 14.7.1 14.7.1     2026-03-12 09:14:23
      const output = execSync('softwareupdate --history --all 2>/dev/null', {
        encoding: 'utf-8',
        timeout: 10000,
      }).trim();

      const dateRegex = /(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/g;
      const dates = Array.from(output.matchAll(dateRegex))
        .map((m) => new Date(m[1]))
        .filter((d) => !isNaN(d.getTime()))
        .sort((a, b) => b.getTime() - a.getTime());

      if (dates.length === 0) {
        return {
          checkType: this.checkType,
          passed: false,
          details: {
            method: 'softwareupdate --history',
            raw: output.slice(0, 500),
            message:
              'No software update history found. The system may not have any installed updates yet.',
          },
          checkedAt: new Date().toISOString(),
        };
      }

      const lastUpdate = dates[0];
      const ageMs = Date.now() - lastUpdate.getTime();
      const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
      const isFresh = ageDays <= MAX_PATCH_AGE_DAYS;

      return {
        checkType: this.checkType,
        passed: isFresh,
        details: {
          method: 'softwareupdate --history',
          raw: `last update: ${lastUpdate.toISOString()} (${ageDays} days ago)`,
          message: isFresh
            ? `Last update installed ${ageDays} days ago`
            : `Last update was ${ageDays} days ago. Install pending updates from System Settings > General > Software Update.`,
        },
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        checkType: this.checkType,
        passed: false,
        details: {
          method: 'softwareupdate --history',
          raw: errorMessage,
          message: 'Unable to determine OS patch freshness',
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }
}
