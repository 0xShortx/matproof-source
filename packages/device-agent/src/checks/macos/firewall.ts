import { execSync } from 'node:child_process';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

/**
 * Checks the macOS application firewall (socketfilterfw / pf).
 *
 * Maps to: ISO 27001 A.8.20–A.8.22, SOC 2 CC6.6, NIS2 Art.21,
 * PCI DSS 1.3.2, HIPAA §164.312(e)(1).
 */
export class MacOSFirewallCheck implements ComplianceCheck {
  checkType = 'firewall' as const;
  displayName = 'Firewall';

  async run(): Promise<CheckResult> {
    const cmd = '/usr/libexec/ApplicationFirewall/socketfilterfw --getglobalstate';
    try {
      const output = execSync(cmd, {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      // socketfilterfw outputs "Firewall is enabled. (State = 1)" or
      // "Firewall is disabled. (State = 0)" on a single line.
      const stateMatch = output.match(/state\s*=\s*(\d+)/i);
      const state = stateMatch ? parseInt(stateMatch[1], 10) : 0;
      const isEnabled = state >= 1; // 1 = on for non-essential, 2 = block-all

      return {
        checkType: this.checkType,
        passed: isEnabled,
        details: {
          method: 'socketfilterfw --getglobalstate',
          raw: output,
          message: isEnabled
            ? state === 2
              ? 'Application firewall is enabled (block all incoming)'
              : 'Application firewall is enabled'
            : 'Application firewall is disabled',
        },
        checkedAt: new Date().toISOString(),
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        checkType: this.checkType,
        passed: false,
        details: {
          method: 'socketfilterfw --getglobalstate',
          raw: errorMessage,
          message: 'Unable to determine firewall status',
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }
}
