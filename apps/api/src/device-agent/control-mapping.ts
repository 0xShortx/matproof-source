/**
 * Maps device-agent check types to framework requirements. Used by the
 * check-in handler to auto-populate `DeviceControlEvidence` rows so the
 * framework page can answer "show me every endpoint complying with
 * ISO 27001 A.8.24" without hand-rolled JOINs.
 *
 * Why two match strategies:
 * - SOC 2 has clean `identifier` values ("CC6.7", "CC9.1") — match those.
 * - ISO 27001 / HIPAA / DORA / NIS 2 / GDPR all have empty `identifier`
 *   columns; the auditor-facing label is embedded in `name`
 *   ("A.8.24 Cryptographic controls", "164.312(a.2.iv) Technical Safeguards").
 *   For those, we match by case-insensitive name-prefix.
 *
 * Adding a new framework: append to the relevant check's array. Adding a new
 * check type: add an entry here and to the `DeviceCheckType` union in the
 * agent + API DTO.
 *
 * The list is intentionally conservative — every entry should be a
 * defensible mapping you'd be willing to show an auditor. Over-mapping a
 * single check to too many controls dilutes the evidence.
 */
export type RequirementMatcher =
  | { framework: string; identifier: string }
  | { framework: string; namePrefix: string };

export const CHECK_TYPE_TO_REQUIREMENTS: Record<string, RequirementMatcher[]> = {
  disk_encryption: [
    { framework: 'ISO 27001', namePrefix: 'A.8.24' },
    { framework: 'ISO 27001', namePrefix: 'A.8.10' }, // Information deletion
    { framework: 'SOC 2', identifier: 'CC6.7' },
    { framework: 'HIPAA', namePrefix: '164.312(a.2.iv)' }, // Encryption and decryption
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'GDPR', namePrefix: 'Article 32' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
  ],
  antivirus: [
    { framework: 'ISO 27001', namePrefix: 'A.8.7' }, // Protection against malware
    { framework: 'SOC 2', identifier: 'CC6.8' }, // Prevent or detect software
    { framework: 'HIPAA', namePrefix: '164.308(a.5.ii.B)' }, // Protection from malicious software
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
  ],
  password_policy: [
    { framework: 'ISO 27001', namePrefix: 'A.5.17' }, // Authentication information
    { framework: 'ISO 27001', namePrefix: 'A.8.5' }, // Secure authentication
    { framework: 'SOC 2', identifier: 'CC6.1' },
    { framework: 'HIPAA', namePrefix: '164.308(a.5.ii.D)' }, // Password management
    { framework: 'NIS 2', namePrefix: 'Article 21' },
  ],
  screen_lock: [
    { framework: 'ISO 27001', namePrefix: 'A.7.7' }, // Clear desk / clear screen
    { framework: 'SOC 2', identifier: 'CC6.6' },
    { framework: 'HIPAA', namePrefix: '164.312(a.2.iii)' }, // Automatic logoff
    { framework: 'NIS 2', namePrefix: 'Article 21' },
  ],
  firewall: [
    { framework: 'ISO 27001', namePrefix: 'A.8.20' }, // Networks security
    { framework: 'ISO 27001', namePrefix: 'A.8.21' }, // Security of network services
    { framework: 'ISO 27001', namePrefix: 'A.8.22' }, // Segregation of networks
    { framework: 'SOC 2', identifier: 'CC6.6' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'Example PCI', namePrefix: '1.3' }, // Network security controls
  ],
  os_patch_freshness: [
    { framework: 'ISO 27001', namePrefix: 'A.8.8' }, // Management of technical vulnerabilities
    { framework: 'SOC 2', identifier: 'CC7.1' },
    { framework: 'HIPAA', namePrefix: '164.308(a.5.ii.A)' }, // Security reminders
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'Example PCI', namePrefix: '6.3' }, // Develop / maintain secure systems
  ],
  av_signature_freshness: [
    { framework: 'ISO 27001', namePrefix: 'A.8.7' },
    { framework: 'SOC 2', identifier: 'CC7.1' },
    { framework: 'HIPAA', namePrefix: '164.308(a.5.ii.B)' },
    { framework: 'Example PCI', namePrefix: '5.3' }, // Anti-malware mechanisms
  ],
  backup: [
    { framework: 'ISO 27001', namePrefix: 'A.8.13' }, // Information backup
    { framework: 'SOC 2', identifier: 'CC9.1' },
    { framework: 'HIPAA', namePrefix: '164.308(a.7.ii.A)' }, // Data backup plan
    { framework: 'NIS 2', namePrefix: 'Article 21' },
  ],
  mdm_enrollment: [
    { framework: 'ISO 27001', namePrefix: 'A.5.10' }, // Acceptable use of information assets
    { framework: 'ISO 27001', namePrefix: 'A.8.1' }, // User endpoint devices
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
  ],
  idle_lock_verified: [
    { framework: 'ISO 27001', namePrefix: 'A.7.7' }, // Clear desk / clear screen
    { framework: 'HIPAA', namePrefix: '164.312(a.2.iii)' }, // Automatic logoff (behavioral)
    { framework: 'SOC 2', identifier: 'CC6.6' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
  ],
  installed_apps: [
    { framework: 'ISO 27001', namePrefix: 'A.8.8' }, // Management of technical vulnerabilities
    { framework: 'SOC 2', identifier: 'CC7.1' }, // System monitoring
    { framework: 'HIPAA', namePrefix: '164.308(a.1.ii.A)' }, // Risk analysis
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'Example PCI', namePrefix: '6.3.1' }, // Vulnerabilities identified
  ],
};

/** Build a Prisma where-clause that finds requirements matching a matcher list. */
export function buildRequirementWhere(
  matchers: RequirementMatcher[],
): { OR: Array<Record<string, unknown>> } {
  return {
    OR: matchers.map((m) =>
      'identifier' in m
        ? {
            framework: { name: m.framework },
            identifier: m.identifier,
          }
        : {
            framework: { name: m.framework },
            name: { startsWith: m.namePrefix, mode: 'insensitive' },
          },
    ),
  };
}
