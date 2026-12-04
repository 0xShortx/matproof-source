import { execSync } from 'node:child_process';
import type { CheckResult } from '../../shared/types';
import type { ComplianceCheck } from '../types';

/**
 * Checks whether the macOS device is enrolled in an MDM (Mobile Device
 * Management) solution. Maps to ISO 27001 A.5.10 ("Acceptable use of
 * information assets"), DORA Art.9, NIS2 Art.21.
 *
 * `profiles status -type enrollment` is the documented way to read
 * Apple's MDM enrollment state. Output is one of:
 *
 *   Enrolled via DEP: Yes|No
 *   MDM enrollment: Yes|No (User Approved|Server)
 *   MDM server: <https://...>
 *
 * Pass = MDM-enrolled. Many SMBs are intentionally not under MDM, so when
 * the org's frameworks don't reference this control, the evidence row is
 * never linked and the device isn't penalised in the framework UI.
 */
export class MacOSMdmEnrollmentCheck implements ComplianceCheck {
  checkType = 'mdm_enrollment' as const;
  displayName = 'MDM enrollment';

  async run(): Promise<CheckResult> {
    try {
      const output = execSync('profiles status -type enrollment 2>&1', {
        encoding: 'utf-8',
        timeout: 5000,
      }).trim();

      const enrolled = /MDM\s+enrollment:\s*Yes/i.test(output);
      const dep = /Enrolled\s+via\s+DEP:\s*Yes/i.test(output);
      const serverMatch = output.match(/MDM\s+server:\s*(\S+)/i);
      const userApproved = /User\s+Approved/i.test(output);

      let message: string;
      if (enrolled && dep) {
        message = userApproved
          ? 'Device is MDM-enrolled via DEP/ABM (user-approved)'
          : 'Device is MDM-enrolled via DEP/ABM';
      } else if (enrolled) {
        message = userApproved
          ? 'Device is MDM-enrolled (user-approved)'
          : 'Device is MDM-enrolled';
      } else {
        message = 'Device is not enrolled in MDM';
      }

      return {
        checkType: this.checkType,
        passed: enrolled,
        details: {
          method: 'profiles status -type enrollment',
          raw: JSON.stringify({
            mdmEnrolled: enrolled,
            depEnrolled: dep,
            userApproved,
            mdmServer: serverMatch?.[1] ?? null,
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
          method: 'profiles status -type enrollment',
          raw: errorMessage,
          message: 'Unable to determine MDM enrollment status',
        },
        checkedAt: new Date().toISOString(),
      };
    }
  }
}
