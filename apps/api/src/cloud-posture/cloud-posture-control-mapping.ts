/**
 * Filter + normalize Prowler's compliance mappings down to the frameworks
 * Matproof actually supports.
 *
 * Prowler emits 30–100+ mappings per finding across many schemes (CIS,
 * AWS-FSBP, MITRE-ATTACK, CISA, FedRAMP, ENS, …). Most are noise for a
 * Matproof customer. This keeps only the live frameworks and gives each a
 * clean display name, so the compliance Finding shows the controls an auditor
 * cares about rather than a wall of irrelevant references.
 *
 * Matproof live frameworks (CLAUDE.md): DORA, NIS2, GDPR, BaFin MaRisk,
 * ISO 27001, ISO 42001, ISO 9001, SOC 2, HIPAA, PCI DSS, NEN 7510.
 */

export interface FrameworkMapping {
  name: string;
  control: string;
}

interface NormalizedControl {
  framework: string;
  control: string;
}

// Ordered: first matching prefix wins. Prowler names are upper/mixed case and
// versioned (e.g. "ISO27001-2013", "PCI-3.2.1"), so we match case-insensitively
// on a prefix.
const FRAMEWORK_PREFIXES: { test: RegExp; display: string }[] = [
  { test: /^iso27001/i, display: 'ISO 27001' },
  { test: /^iso42001/i, display: 'ISO 42001' },
  { test: /^iso9001/i, display: 'ISO 9001' },
  { test: /^soc2/i, display: 'SOC 2' },
  { test: /^gdpr/i, display: 'GDPR' },
  { test: /^hipaa/i, display: 'HIPAA' },
  { test: /^pci/i, display: 'PCI DSS' },
  { test: /^nis2/i, display: 'NIS2' },
  { test: /^dora/i, display: 'DORA' },
  { test: /^nen[-_]?7510/i, display: 'NEN 7510' },
  { test: /^marisk/i, display: 'BaFin MaRisk' },
];

/**
 * Keep only mappings to Matproof-supported frameworks, de-duplicated and
 * normalized to display names. Returns at most `limit` entries.
 */
export function relevantFrameworkControls(
  frameworks: FrameworkMapping[] | null | undefined,
  limit = 12,
): NormalizedControl[] {
  if (!frameworks?.length) return [];
  const seen = new Set<string>();
  const out: NormalizedControl[] = [];

  for (const fw of frameworks) {
    const match = FRAMEWORK_PREFIXES.find((p) => p.test.test(fw.name));
    if (!match) continue;
    const control = (fw.control ?? '').trim();
    if (!control) continue;
    const key = `${match.display}:${control}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ framework: match.display, control });
    if (out.length >= limit) break;
  }
  return out;
}

/** A compact one-line "Maps to: …" summary for the Finding content. */
export function formatMappedControls(controls: NormalizedControl[]): string | null {
  if (!controls.length) return null;
  const byFramework = new Map<string, string[]>();
  for (const c of controls) {
    const list = byFramework.get(c.framework) ?? [];
    list.push(c.control);
    byFramework.set(c.framework, list);
  }
  const parts = [...byFramework.entries()].map(
    ([framework, ctrls]) => `${framework} ${ctrls.join(', ')}`,
  );
  return `Maps to: ${parts.join(' · ')}`;
}
