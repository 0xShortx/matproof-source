import { execSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

const MAX_SIGNATURE_AGE_DAYS = 7;

/**
 * Checks how recently macOS XProtect (and supporting Apple security
 * configuration data) was updated. Apple ships these silently via
 * `softwareupdate --background`; if a machine has been offline or has
 * the background service disabled, definitions go stale.
 *
 * Maps to: ISO 27001 A.8.7, SOC 2 CC7.1, PCI DSS 5.3.2, HIPAA
 * §164.308(a)(5)(ii)(B).
 */
export class MacOSAvSignatureFreshnessCheck implements ComplianceCheck {
  checkType = 'av_signature_freshness' as const;
  displayName = 'Antivirus Signature Freshness';

  async run(): Promise<CheckResult> {
    // Newest mtime across the canonical XProtect components is the most
    // reliable proxy for "definitions are current". We check both legacy
    // and modern paths because Apple has moved them around over releases.
    const candidates = [
      '/Library/Apple/System/Library/CoreServices/XProtect.bundle/Contents/Resources/XProtect.yara',
      '/Library/Apple/System/Library/CoreServices/XProtect.bundle/Contents/Info.plist',
      '/var/db/com.apple.xprotect/XProtect.bundle/Contents/Resources/XProtect.yara',
      '/Library/Apple/System/Library/CoreServices/MRT.app/Contents/Info.plist',
    ];

    const mtimes: { path: string; mtime: Date }[] = [];
    for (const path of candidates) {
      try {
        if (existsSync(path)) {
          const stat = statSync(path);
          mtimes.push({ path, mtime: stat.mtime });
        }
      } catch {
        // Permission errors are expected on some sandboxed paths.
      }
    }

    // Fall back to softwareupdate's record of XProtect installs if no
    // file path was readable.
    let raw = mtimes
      .map((m) => `${m.path}: ${m.mtime.toISOString()}`)
      .join('\n');

    if (mtimes.length === 0) {
      try {
        raw = execSync(
          "softwareupdate --history --all 2>/dev/null | grep -iE 'xprotect|mrt|configuration data' | head -3",
          { encoding: 'utf-8', timeout: 5000 },
        ).trim();
        // Pull the latest date out of the output, if present.
        const dateMatch = raw.match(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
        if (dateMatch) {
          mtimes.push({ path: 'softwareupdate-history', mtime: new Date(dateMatch[1]) });
        }
      } catch {
        // Will fall through to "unable to determine" below.
      }
    }

    if (mtimes.length === 0) {
      return {
        checkType: this.checkType,
        passed: false,
        details: {
          method: 'XProtect mtime',
          raw: raw || 'no XProtect components found',
          message:
            'Unable to determine antivirus signature freshness. Check that XProtect is installed and System Settings > General > Software Update has automatic updates enabled.',
        },
        checkedAt: new Date().toISOString(),
      };
    }

    const newest = mtimes.reduce((a, b) => (a.mtime > b.mtime ? a : b));
    const ageMs = Date.now() - newest.mtime.getTime();
    const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
    const isFresh = ageDays <= MAX_SIGNATURE_AGE_DAYS;

    return {
      checkType: this.checkType,
      passed: isFresh,
      details: {
        method: 'XProtect mtime',
        raw,
        message: isFresh
          ? `XProtect definitions updated ${ageDays} day(s) ago`
          : `XProtect definitions are ${ageDays} days old. Run 'sudo softwareupdate --background' or enable automatic updates.`,
      },
      checkedAt: new Date().toISOString(),
    };
  }
}
