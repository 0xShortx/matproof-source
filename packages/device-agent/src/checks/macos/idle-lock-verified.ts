import { execSync } from 'node:child_process';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

const MAX_IDLE_TIME_SECONDS = 300; // 5 min — stricter than screen_lock (15 min)
const MAX_PASSWORD_DELAY_SECONDS = 0; // no grace period after lock

/**
 * Stricter form of the basic `screen_lock` check that verifies idle-lock
 * is enforced WITHOUT a password grace period. Maps to HIPAA
 * §164.312(a)(2)(iii) ("automatic logoff") which auditors interpret as
 * "session locks within X minutes of idle AND password is required
 * immediately on resume".
 *
 * This check is *behavior-adjacent*: it inspects the configuration that
 * controls the behavior on unlocked-after-idle (idle threshold ≤ 5 min,
 * password required, zero delay between lock and password prompt). A
 * fully behavioral one-shot test (simulating idle and watching for the
 * lock to fire) is on the roadmap as a v0.0.4+ enhancement.
 *
 * If the basic `screen_lock` check passes but this one fails, the device
 * has a screensaver-with-password configured but the password isn't
 * required immediately — an attacker with physical access could resume
 * the session before the password prompt triggers.
 */
export class MacOSIdleLockVerifiedCheck implements ComplianceCheck {
  checkType = 'idle_lock_verified' as const;
  displayName = 'Idle lock enforced';

  async run(): Promise<CheckResult> {
    try {
      const idleTime = readDefault('com.apple.screensaver', 'idleTime');
      const askForPassword = readDefault(
        'com.apple.screensaver',
        'askForPassword',
      );
      const passwordDelay = readDefault(
        'com.apple.screensaver',
        'askForPasswordDelay',
      );
      const sysadminctlOutput = readSysadminctlScreenLock();

      const sysadminctlImmediate = sysadminctlOutput
        ? /delay\s+is\s+immediate/i.test(sysadminctlOutput) ||
          /delay\s+is\s+0/i.test(sysadminctlOutput)
        : false;

      const idleOk =
        idleTime !== null && idleTime > 0 && idleTime <= MAX_IDLE_TIME_SECONDS;
      const passwordOk = askForPassword === 1;
      const noGracePeriod =
        passwordDelay !== null
          ? passwordDelay <= MAX_PASSWORD_DELAY_SECONDS
          : sysadminctlImmediate;

      const passed = idleOk && passwordOk && noGracePeriod;

      let message: string;
      if (passed) {
        message = `Idle lock enforced: ${idleTime}s idle, password required immediately`;
      } else if (!idleOk) {
        message =
          idleTime === null || idleTime === 0
            ? 'Screensaver idle time is not configured'
            : `Idle time of ${idleTime}s exceeds ${MAX_IDLE_TIME_SECONDS}s threshold`;
      } else if (!passwordOk) {
        message = 'Password is not required after screensaver';
      } else {
        message =
          passwordDelay !== null
            ? `Password is required after a ${passwordDelay}s grace period (must be 0)`
            : 'Password is required but the grace period could not be confirmed';
      }

      return {
        checkType: this.checkType,
        passed,
        details: {
          method: 'defaults-read + sysadminctl',
          raw: JSON.stringify({
            idleTime,
            askForPassword,
            passwordDelay,
            sysadminctlImmediate,
          }),
          message,
        },
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        checkType: this.checkType,
        passed: false,
        details: {
          method: 'defaults-read',
          raw: errorMessage,
          message: 'Unable to determine idle-lock enforcement settings',
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }
}

function readDefault(domain: string, key: string): number | null {
  for (const flags of ['-currentHost ', '']) {
    try {
      const out = execSync(`defaults ${flags}read ${domain} ${key} 2>/dev/null`, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();
      const n = parseInt(out, 10);
      if (!Number.isNaN(n)) return n;
    } catch {
      // try next flag set
    }
  }
  return null;
}

function readSysadminctlScreenLock(): string | null {
  try {
    return execSync('sysadminctl -screenLock status 2>&1', {
      encoding: 'utf-8',
      timeout: 5000,
    }).trim();
  } catch {
    return null;
  }
}
