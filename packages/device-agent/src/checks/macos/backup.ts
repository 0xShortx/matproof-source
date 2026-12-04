import { execSync } from 'node:child_process';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

/**
 * Checks whether Time Machine backups are configured and recent.
 *
 * Maps to: ISO 27001 A.8.13 (Information backup), SOC 2 CC9.1,
 * HIPAA §164.308(a)(7) (Contingency Plan).
 *
 * Pass conditions: Time Machine has at least one configured destination
 * AND a backup completed in the last 7 days. We allow "configured but no
 * recent backup" to fail explicitly because un-run backups are a common
 * audit finding.
 */
export class MacOSBackupCheck implements ComplianceCheck {
  checkType = 'backup' as const;
  displayName = 'Backup (Time Machine)';

  async run(): Promise<CheckResult> {
    try {
      // tmutil destinationinfo returns one block per destination; absent
      // any destination it exits 0 with empty output (or specific error).
      const dest = execSync('/usr/bin/tmutil destinationinfo 2>/dev/null', {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      const hasDestination = /Name\s+:/.test(dest);

      if (!hasDestination) {
        return {
          checkType: this.checkType,
          passed: false,
          details: {
            method: 'tmutil destinationinfo',
            raw: dest || '(empty)',
            message:
              'No Time Machine destination configured. Set one in System Settings > General > Time Machine.',
          },
          checkedAt: new Date().toISOString(),
        };
      }

      // Latest backup timestamp.
      const latestRaw = execSync('/usr/bin/tmutil latestbackup 2>/dev/null || true', {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      // tmutil latestbackup returns a path like .../Backups.backupdb/.../2026-04-29-130145
      // The trailing component is YYYY-MM-DD-HHMMSS.
      const tsMatch = latestRaw.match(/(\d{4}-\d{2}-\d{2})-(\d{2})(\d{2})(\d{2})(?!\d)/);

      if (!tsMatch) {
        return {
          checkType: this.checkType,
          passed: false,
          details: {
            method: 'tmutil latestbackup',
            raw: latestRaw || '(empty)',
            message:
              'Time Machine destination is configured but no completed backups found. Trigger a backup from System Settings > General > Time Machine.',
          },
          checkedAt: new Date().toISOString(),
        };
      }

      const lastBackup = new Date(
        `${tsMatch[1]}T${tsMatch[2]}:${tsMatch[3]}:${tsMatch[4]}`,
      );
      const ageMs = Date.now() - lastBackup.getTime();
      const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
      const isFresh = ageDays <= 7;

      return {
        checkType: this.checkType,
        passed: isFresh,
        details: {
          method: 'tmutil destinationinfo + latestbackup',
          raw: `latest: ${lastBackup.toISOString()} (${ageDays}d ago)`,
          message: isFresh
            ? `Last Time Machine backup completed ${ageDays} day(s) ago`
            : `Last backup was ${ageDays} days ago. Connect your Time Machine destination and run a backup.`,
        },
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        checkType: this.checkType,
        passed: false,
        details: {
          method: 'tmutil',
          raw: errorMessage,
          message: 'Unable to determine Time Machine status',
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }
}
