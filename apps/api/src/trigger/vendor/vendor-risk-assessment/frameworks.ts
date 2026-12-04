export type OrgFramework = {
  id: string;
  name: string;
  version: string;
  description: string;
};

type FrameworkRule = {
  /**
   * Regex is matched against normalized `name + description` for the framework.
   * Centralizing matching here keeps the rest of the code framework-agnostic.
   */
  match: RegExp;
  checks: string[];
};

const FRAMEWORK_RULES: FrameworkRule[] = [
  {
    match: /\bsoc\s*2\b/i,
    checks: [
      'Review their SOC 2 report (Type I / Type II) and note any exceptions.',
    ],
  },
  {
    match: /\biso\s*27001\b/i,
    checks: [
      'Review their ISO 27001 certificate and scope/SoA (if available).',
    ],
  },
  {
    match: /\bgdpr\b/i,
    checks: [
      'Check for a DPA (Data Processing Agreement) and confirm GDPR commitments.',
    ],
  },
  {
    match: /\bhipaa\b/i,
    checks: [
      'If PHI is involved, confirm whether they offer a BAA and required safeguards.',
    ],
  },
  {
    match: /\bpci\b|\bpci\s*dss\b/i,
    checks: [
      'If payment data is involved, confirm PCI DSS compliance / attestation.',
    ],
  },
  {
    match: /\bdora\b/i,
    checks: [
      'Assess ICT third-party risk per DORA Art. 28. Verify contractual provisions (SLAs, audit rights, exit strategy, subcontracting disclosure).',
    ],
  },
  {
    match: /\bnis\s*2\b/i,
    checks: [
      'Evaluate supplier cybersecurity posture per NIS2 Art. 21(2)(d). Verify supply chain security measures and incident notification capabilities.',
    ],
  },
  {
    match: /\bmarisk\b|bafin/i,
    checks: [
      'Assess outsourcing risk per MaRisk AT 9. Check outsourcing classification (material/non-material) and required contractual clauses.',
    ],
  },
  {
    match: /\bnen\s*7510\b/i,
    checks: [
      'Verify supplier compliance with NEN 7510 healthcare information security requirements. Check DPA and health data processing safeguards.',
    ],
  },
  {
    match: /\biso\s*42001\b|\bai\s*act\b|\beuaia\b/i,
    checks: [
      'If AI systems are involved, assess supplier AI governance and transparency obligations per ISO 42001 / EU AI Act.',
    ],
  },
  {
    match: /\bnist\s*csf\b/i,
    checks: [
      'Review supplier alignment with NIST CSF v2.0 Govern and Identify functions. Assess supply chain risk management maturity.',
    ],
  },
  {
    match: /\bcyber\s*resilience\b|\bcra\b/i,
    checks: [
      'If digital products are involved, verify CRA compliance including vulnerability handling, SBOM availability, and security update mechanisms.',
    ],
  },
];

const DEFAULT_FRAMEWORKS: OrgFramework[] = [
  {
    id: 'default_soc2',
    name: 'SOC 2',
    version: 'Latest',
    description: 'Service Organization Control 2 (Trust Services Criteria)',
  },
  {
    id: 'default_iso27001',
    name: 'ISO 27001',
    version: 'Latest',
    description: 'AI management / security standard',
  },
];

export function buildFrameworkChecklist(frameworks: OrgFramework[]): string[] {
  if (frameworks.length === 0) return [];

  const normalizedSources = frameworks.map((f) =>
    `${f.name} ${f.description ?? ''}`.trim().toLowerCase(),
  );

  const checks = new Set<string>();

  for (const source of normalizedSources) {
    for (const rule of FRAMEWORK_RULES) {
      if (!rule.match.test(source)) continue;
      for (const check of rule.checks) checks.add(check);
    }
  }

  // Generic fallback if the org uses frameworks we don't explicitly recognize
  if (checks.size === 0) {
    const frameworkList = frameworks
      .map((f) => f.name)
      .filter(Boolean)
      .join(', ');
    if (frameworkList) {
      return [
        `Review vendor documentation relevant to your frameworks: ${frameworkList}.`,
      ];
    }
  }

  return Array.from(checks);
}

export function getDefaultFrameworks(): OrgFramework[] {
  return DEFAULT_FRAMEWORKS;
}

/**
 * Fetch the organization's actual selected frameworks from the database.
 * Falls back to DEFAULT_FRAMEWORKS if none found.
 */
export async function getOrganizationFrameworks(
  organizationId: string,
  prisma: {
    frameworkInstance: {
      findMany: (args: {
        where: { organizationId: string };
        include: {
          framework: { select: { name: boolean; version: boolean; description: boolean } };
        };
      }) => Promise<
        Array<{
          id: string;
          framework: { name: string; version: string | null; description: string | null };
        }>
      >;
    };
  },
): Promise<OrgFramework[]> {
  const instances = await prisma.frameworkInstance.findMany({
    where: { organizationId },
    include: {
      framework: {
        select: { name: true, version: true, description: true },
      },
    },
  });

  if (instances.length === 0) return DEFAULT_FRAMEWORKS;

  return instances.map((fi) => ({
    id: fi.id,
    name: fi.framework.name,
    version: fi.framework.version ?? 'Latest',
    description: fi.framework.description ?? '',
  }));
}
