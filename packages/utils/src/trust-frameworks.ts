/**
 * Trust portal frameworks: the per-framework on/off switch and status field
 * on the `Trust` row, and the FrameworkEditorFramework names that map to
 * them. Shared by apps/api (public trust page) and apps/app (turning the
 * switches on when the portal is first enabled).
 */

/** Trust switch + status field per framework, in display order. */
export const TRUST_FRAMEWORKS: Array<{
  key: string;
  label: string;
  toggle: string;
  statusField: string;
  /** FrameworkEditorFramework names that count as this framework. */
  names: string[];
}> = [
  { key: 'iso_27001', label: 'ISO 27001', toggle: 'iso27001', statusField: 'iso27001_status', names: ['ISO 27001'] },
  { key: 'nis2', label: 'NIS2', toggle: 'nis2', statusField: 'nis2_status', names: ['NIS 2', 'NIS2', 'NIS2 (Germany / BSIG)'] },
  { key: 'dora', label: 'DORA', toggle: 'dora', statusField: 'dora_status', names: ['DORA'] },
  { key: 'gdpr', label: 'GDPR', toggle: 'gdpr', statusField: 'gdpr_status', names: ['GDPR'] },
  { key: 'soc2_type1', label: 'SOC 2 Type 1', toggle: 'soc2type1', statusField: 'soc2type1_status', names: [] },
  { key: 'soc2_type2', label: 'SOC 2 Type 2', toggle: 'soc2type2', statusField: 'soc2type2_status', names: [] },
  { key: 'soc2', label: 'SOC 2', toggle: 'soc2', statusField: 'soc2_status', names: ['SOC 2'] },
  { key: 'iso_42001', label: 'ISO 42001', toggle: 'iso42001', statusField: 'iso42001_status', names: ['ISO 42001'] },
  { key: 'iso_9001', label: 'ISO 9001', toggle: 'iso9001', statusField: 'iso9001_status', names: ['ISO 9001'] },
  { key: 'hipaa', label: 'HIPAA', toggle: 'hipaa', statusField: 'hipaa_status', names: ['HIPAA'] },
  { key: 'pci_dss', label: 'PCI DSS', toggle: 'pci_dss', statusField: 'pci_dss_status', names: ['PCI DSS'] },
  { key: 'nen_7510', label: 'NEN 7510', toggle: 'nen7510', statusField: 'nen7510_status', names: ['NEN 7510'] },
  { key: 'bafin_marisk', label: 'BaFin MaRisk', toggle: 'bafinmarisk', statusField: 'bafinmarisk_status', names: ['BaFin MaRisk'] },
  { key: 'nist_csf', label: 'NIST CSF', toggle: 'nistcsf', statusField: 'nistcsf_status', names: ['NIST CSF'] },
  { key: 'eu_ai_act', label: 'EU AI Act', toggle: 'euaiact', statusField: 'euaiact_status', names: ['EU AI Act'] },
  { key: 'cra', label: 'Cyber Resilience Act', toggle: 'cra', statusField: 'cra_status', names: ['Cyber Resilience Act'] },
  { key: 'csrd', label: 'CSRD', toggle: 'csrd', statusField: 'csrd_status', names: ['CSRD Supply Chain'] },
];

/**
 * Trust switch field names (for example `iso27001`, `nis2`) for the given
 * FrameworkEditorFramework names. Unknown names are ignored.
 */
export function trustTogglesForFrameworkNames(names: string[]): string[] {
  const toggles = new Set<string>();
  for (const name of names) {
    const match = TRUST_FRAMEWORKS.find((f) => f.names.includes(name));
    if (match) toggles.add(match.toggle);
  }
  return TRUST_FRAMEWORKS.map((f) => f.toggle).filter((t) => toggles.has(t));
}

/** True when no framework switch is on yet (a never-configured portal). */
export function noTrustToggleOn(trust: Record<string, unknown>): boolean {
  return TRUST_FRAMEWORKS.every((f) => trust[f.toggle] !== true);
}
