// Module catalog — the single source of truth for which billable products
// exist. Adding a module = one line here. Shared by the app, the API, and the
// admin Modules panel. Pure data (no DB import) so it's safe to import anywhere.
//
// Features/rollout flags are NOT modules — those live in PostHog.

export type ModuleStatus = 'GA' | 'BETA' | 'SOON';

export interface ModuleDef {
  /** Stable catalog key, stored as Entitlement.moduleKey. */
  key: string;
  label: string;
  status: ModuleStatus;
  /** Whether the module is sold (drives source-aware admin behaviour). */
  billable: boolean;
  /**
   * Legacy `Organization` boolean column kept in sync during the migration.
   * `undefined` => table-only module (no boolean ever) — the target state for
   * all new modules.
   */
  legacyFlag?: 'hasAccess' | 'hasPentestAccess' | 'hasCloudSecurityAccess';
}

export const MODULES = [
  { key: 'compliance', label: 'Compliance', status: 'GA', billable: true, legacyFlag: 'hasAccess' },
  { key: 'pentest', label: 'Penetration Testing', status: 'GA', billable: true, legacyFlag: 'hasPentestAccess' },
  // cloud-posture is table-only (the first graduated module): no legacyFlag,
  // so hasModule() reads the Entitlement row, not the (now vestigial)
  // Organization.hasCloudSecurityAccess column.
  { key: 'cloud-posture', label: 'Cloud Security Posture', status: 'BETA', billable: true },
  // Confidential AI mode: routes this org's frontier AI call-sites (policy
  // prose, agentic chats) to Privatemode confidential inference instead of
  // OpenAI/Anthropic, so NO compliance data leaves the attested EU enclave.
  // Default OFF — enabling accepts the confidential models for policy
  // generation (see docs/privatemode-migration-2026-06/plan.md §6). Table-only.
  { key: 'confidential-inference', label: 'Confidential AI Mode', status: 'BETA', billable: true },
  // Table-only: discovery of unregistered AI tools (endpoint + OAuth) feeding
  // the AI System registry. The registry stays free; discovery is the billable
  // capability.
  { key: 'shadow-ai-discovery', label: 'Shadow AI Discovery', status: 'BETA', billable: true },
  // Threat-led ATT&CK scenario testing (DORA Art. 25/26). Premium add-on on top
  // of pentest: the Scenarios catalog is visible to pentest orgs as an upsell,
  // but RUNNING a scenario requires this entitlement. Table-only; billed hybrid
  // (module sub + metered scenario_run). The engine is matproof-sentinel.
  { key: 'threat-led-testing', label: 'Threat-Led Scenario Testing', status: 'BETA', billable: true },
  // The living Annex IV technical file: continuous conformity evidence for
  // high-risk AI *providers* — change ledger + substantial-modification
  // verdicts (Art. 111 / 43(4)), sealed document versions, connector-driven
  // freshness. The AI System registry, classification and FRIA stay free; the
  // continuously-maintained technical file is the billable capability.
  // Table-only. Priced per documented system — see
  // plan-living-annex-iv-2026-07-21.md §6.3 (open).
  { key: 'ai-act', label: 'EU AI Act Technical File', status: 'BETA', billable: true },
  // Future modules are table-only — omit legacyFlag, never add a boolean column:
  // { key: 'vuln-trivy', label: 'Vulnerability Scanning', status: 'SOON', billable: true },
] as const satisfies readonly ModuleDef[];

export type ModuleKey = (typeof MODULES)[number]['key'];

export const MODULE_KEYS: readonly ModuleKey[] = MODULES.map((m) => m.key);

export function getModule(key: string): ModuleDef | undefined {
  return MODULES.find((m) => m.key === key);
}

export function isModuleKey(key: string): key is ModuleKey {
  return MODULES.some((m) => m.key === key);
}
