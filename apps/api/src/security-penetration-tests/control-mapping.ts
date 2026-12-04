/**
 * Maps Sentinel pentest agents to framework requirements. Used by the
 * scan-complete webhook handler to auto-populate `PentestControlEvidence`
 * rows so the framework page can answer "show me NIS 2 Art. 21 evidence
 * from the last pentest" without rejoining Sentinel finding data at read
 * time.
 *
 * v1 maps at the agent level (webapp / api / infra / cloud / supply_chain
 * / source_code / mobile / browser / recon). CWE-level mapping for
 * finer-grained evidence is deferred to v2.
 *
 * Match strategy mirrors device-agent/control-mapping.ts:
 *   - SOC 2 has clean `identifier` values ("CC7.1") — match those.
 *   - ISO 27001 / HIPAA / DORA / NIS 2 / GDPR / PCI all embed the
 *     auditor-facing label in `name` — match by case-insensitive
 *     name-prefix.
 *
 * Conservative-by-design: every entry should be a defensible mapping
 * you'd be willing to show an auditor. Over-mapping dilutes evidence.
 */
export type RequirementMatcher =
  | { framework: string; identifier: string }
  | { framework: string; namePrefix: string };

/**
 * Sentinel agent names. Keep in sync with the `agent` enum in the
 * Sentinel `PentestFinding` schema (apps/api/.../pentest-engine-client.ts).
 * `validator` intentionally omitted — it validates other agents' findings,
 * not its own evidence surface.
 */
export type SentinelAgent =
  | 'webapp'
  | 'api'
  | 'infra'
  | 'cloud'
  | 'supply_chain'
  | 'source_code'
  | 'mobile'
  | 'browser'
  | 'recon';

export const AGENT_TO_REQUIREMENTS: Record<SentinelAgent, RequirementMatcher[]> = {
  webapp: [
    { framework: 'ISO 27001', namePrefix: 'A.8.26' }, // Application security requirements
    { framework: 'ISO 27001', namePrefix: 'A.8.28' }, // Secure coding
    { framework: 'ISO 27001', namePrefix: 'A.8.29' }, // Security testing in development and acceptance
    { framework: 'SOC 2', identifier: 'CC7.1' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'DORA', namePrefix: 'DORA-Art.25' }, // Testing of ICT tools and systems
    { framework: 'Example PCI', namePrefix: '11.3' }, // External and internal penetration testing
    { framework: 'Example PCI', namePrefix: '6.2' }, // Bespoke and custom software developed securely
  ],
  api: [
    { framework: 'ISO 27001', namePrefix: 'A.8.26' }, // Application security requirements
    { framework: 'ISO 27001', namePrefix: 'A.5.16' }, // Identity management
    { framework: 'ISO 27001', namePrefix: 'A.8.5' }, // Secure authentication
    { framework: 'SOC 2', identifier: 'CC6.1' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'Example PCI', namePrefix: '6.2' },
  ],
  infra: [
    { framework: 'ISO 27001', namePrefix: 'A.8.20' }, // Networks security
    { framework: 'ISO 27001', namePrefix: 'A.8.21' }, // Security of network services
    { framework: 'ISO 27001', namePrefix: 'A.8.22' }, // Segregation of networks
    { framework: 'ISO 27001', namePrefix: 'A.8.9' }, // Configuration management
    { framework: 'SOC 2', identifier: 'CC6.6' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'Example PCI', namePrefix: '1.3' },
    { framework: 'Example PCI', namePrefix: '11.3' },
  ],
  cloud: [
    { framework: 'ISO 27001', namePrefix: 'A.5.23' }, // Information security for use of cloud services
    { framework: 'ISO 27001', namePrefix: 'A.5.15' }, // Access control
    { framework: 'ISO 27001', namePrefix: 'A.8.2' }, // Privileged access rights
    { framework: 'SOC 2', identifier: 'CC6.1' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
  ],
  supply_chain: [
    { framework: 'ISO 27001', namePrefix: 'A.5.19' }, // Information security in supplier relationships
    { framework: 'ISO 27001', namePrefix: 'A.5.20' }, // Addressing information security within supplier agreements
    { framework: 'ISO 27001', namePrefix: 'A.5.21' }, // Managing information security in the ICT supply chain
    { framework: 'ISO 27001', namePrefix: 'A.8.8' }, // Management of technical vulnerabilities
    { framework: 'SOC 2', identifier: 'CC9.2' },
    { framework: 'NIS 2', namePrefix: 'Article 21' }, // includes supply-chain security
    { framework: 'DORA', namePrefix: 'DORA-Art.28' }, // ICT third-party risk — general principles
    { framework: 'Example PCI', namePrefix: '6.3.1' }, // Vulnerabilities identified
    { framework: 'Example PCI', namePrefix: '6.3.3' }, // System components protected from known vulnerabilities
  ],
  source_code: [
    { framework: 'ISO 27001', namePrefix: 'A.8.28' }, // Secure coding
    { framework: 'ISO 27001', namePrefix: 'A.8.25' }, // Secure development life cycle
    { framework: 'ISO 27001', namePrefix: 'A.8.31' }, // Separation of development, test and production environments
    { framework: 'SOC 2', identifier: 'CC8.1' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
    { framework: 'DORA', namePrefix: 'DORA-Art.9' },
    { framework: 'Example PCI', namePrefix: '6.2' },
  ],
  mobile: [
    { framework: 'ISO 27001', namePrefix: 'A.8.1' }, // User endpoint devices
    { framework: 'ISO 27001', namePrefix: 'A.8.26' }, // Application security requirements
    { framework: 'SOC 2', identifier: 'CC6.7' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
  ],
  browser: [
    { framework: 'ISO 27001', namePrefix: 'A.8.26' }, // Application security requirements
    { framework: 'ISO 27001', namePrefix: 'A.8.7' }, // Protection against malware
    { framework: 'SOC 2', identifier: 'CC7.1' },
  ],
  recon: [
    { framework: 'ISO 27001', namePrefix: 'A.8.9' }, // Configuration management
    { framework: 'ISO 27001', namePrefix: 'A.8.16' }, // Monitoring activities
    { framework: 'ISO 27001', namePrefix: 'A.5.7' }, // Threat intelligence
    { framework: 'SOC 2', identifier: 'CC7.1' },
    { framework: 'NIS 2', namePrefix: 'Article 21' },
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

/** Returns `true` if the string is a Sentinel agent we have a mapping for. */
export function isSentinelAgent(value: string): value is SentinelAgent {
  return value in AGENT_TO_REQUIREMENTS;
}
