import {
  getBrowserAutomationAgentModel,
  getBrowserAutomationModel,
  getStagehandApiUrlForRegion,
} from './browser-automation-model';

describe('browser automation model', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('is provider-prefixed', () => {
    // Stagehand's LLMProvider calls the bare form deprecated and looks it up in
    // a map that no longer contains any Claude 3.x name.
    delete process.env.BROWSER_AUTOMATION_MODEL;
    expect(getBrowserAutomationModel()).toMatch(/^anthropic\//);
  });

  it('is not a Claude 3.x name — those were removed from Stagehand', () => {
    delete process.env.BROWSER_AUTOMATION_MODEL;
    expect(getBrowserAutomationModel()).not.toMatch(/claude-3/);
  });

  it('uses a model the computer-use agent map accepts', () => {
    // AgentProvider strips the prefix and requires the remainder to be a key in
    // a map far smaller than the set of models the provider itself accepts, so a
    // model valid for the LLM path can still be refused here. These keys are
    // present in both 3.0.8 and 3.7.1, which matters because the runtime version
    // is resolved at image build time.
    const cuaSupported = new Set([
      'claude-sonnet-4-20250514',
      'claude-sonnet-4-5-20250929',
      'claude-opus-4-5-20251101',
      'claude-haiku-4-5-20251001',
    ]);
    const bare = getBrowserAutomationAgentModel().split('/').slice(1).join('/');
    expect(cuaSupported.has(bare)).toBe(true);
  });

  it('honours an env override', () => {
    process.env.BROWSER_AUTOMATION_MODEL =
      'anthropic/claude-haiku-4-5-20251001';
    expect(getBrowserAutomationModel()).toBe(
      'anthropic/claude-haiku-4-5-20251001',
    );
  });

  describe('regional API url', () => {
    it('maps eu-central-1 to the euc1 endpoint, not the us-west-2 default', () => {
      // Our sessions are pinned to eu-central-1 for EU residency. Stagehand's
      // client defaults to us-west-2 and every call then fails with
      // "Session is in region 'eu-central-1' but this API instance serves
      // 'us-west-2'".
      expect(getStagehandApiUrlForRegion('eu-central-1')).toBe(
        'https://api.euc1.stagehand.browserbase.com',
      );
    });

    it('falls back to us-west-2 for an unknown region rather than throwing', () => {
      expect(getStagehandApiUrlForRegion('mars-1')).toBe(
        'https://api.stagehand.browserbase.com',
      );
    });
  });
});
