/**
 * The model Stagehand uses to drive a browser.
 *
 * Kept in one place, and env-overridable, because getting it wrong fails at
 * runtime with `UnsupportedModelError: Unsupported model.` and nothing catches
 * it earlier — not typecheck, not tests. On 2026-07-30 that took down the whole
 * connect flow on staging: navigate reported success while the page never
 * moved, check-auth 500'd, and no connection could be saved.
 *
 * Two rules the name has to satisfy, because Stagehand validates it twice
 * through different paths:
 *
 *  1. `new Stagehand({ model })` -> LLMProvider. A name WITHOUT a "/" is looked
 *     up in an internal map, and Stagehand's own code calls that form
 *     deprecated. Use the `provider/model` form so it resolves via the AI SDK.
 *
 *  2. `.agent({ cua: true, model })` -> AgentProvider, which strips the prefix
 *     and requires the remainder to be a key in its computer-use map. That map
 *     is much smaller than the set of models the provider accepts, so a model
 *     valid for (1) can still be rejected by (2).
 *
 * `claude-sonnet-4-5-20250929` satisfies both in Stagehand 3.7.1. Claude 3.x
 * names were removed in 3.x of Stagehand entirely — the previous value here,
 * `claude-3-7-sonnet-latest`, is not accepted by either path.
 *
 * Sonnet rather than Opus is deliberate: a computer-use run is many round trips
 * over screenshots, so this is the per-step cost of every automation.
 */
const DEFAULT_BROWSER_AUTOMATION_MODEL = 'anthropic/claude-sonnet-4-5-20250929';

export function getBrowserAutomationModel(): string {
  return (
    process.env.BROWSER_AUTOMATION_MODEL || DEFAULT_BROWSER_AUTOMATION_MODEL
  );
}

/**
 * The computer-use agent path needs the bare name: AgentProvider looks up
 * everything after the first "/" in its own map.
 */
export function getBrowserAutomationAgentModel(): string {
  return getBrowserAutomationModel();
}

/**
 * Stagehand's API is regional and its client defaults to us-west-2, while our
 * sessions are pinned to eu-central-1 for EU data residency. Attaching to an
 * existing session via `browserbaseSessionID` gives Stagehand no way to infer
 * the region, and 3.7.1 exposes no `region`/`apiUrl` constructor option — the
 * only lever is the STAGEHAND_API_URL env var, which it reads per request.
 *
 * Mismatched, every call fails with:
 *   "Session is in region 'eu-central-1' but this API instance serves
 *    'us-west-2'. Please route your request to the eu-central-1 Stagehand..."
 *
 * Mirrors Stagehand's own REGION_API_URLS. Derived from the region rather than
 * configured separately, because two independent settings that must agree is
 * precisely how this broke.
 */
const REGION_API_URLS: Record<string, string> = {
  'us-west-2': 'https://api.stagehand.browserbase.com',
  'us-east-1': 'https://api.use1.stagehand.browserbase.com',
  'eu-central-1': 'https://api.euc1.stagehand.browserbase.com',
  'ap-southeast-1': 'https://api.apse1.stagehand.browserbase.com',
};

export function getStagehandApiUrlForRegion(region: string): string {
  return REGION_API_URLS[region] ?? REGION_API_URLS['us-west-2'];
}

/**
 * Points Stagehand's client at the region the session actually runs in.
 *
 * An explicit STAGEHAND_API_URL always wins, so this can be overridden per
 * environment without a code change.
 */
export function applyStagehandRegion(region: string): void {
  if (!process.env.STAGEHAND_API_URL) {
    process.env.STAGEHAND_API_URL = getStagehandApiUrlForRegion(region);
  }
}
