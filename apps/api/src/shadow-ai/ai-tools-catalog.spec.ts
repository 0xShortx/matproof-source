import {
  matchEndpointApp,
  matchOauthApp,
  matchBrowserExtension,
  getAiTool,
} from './ai-tools-catalog';

describe('ai-tools-catalog', () => {
  describe('matchEndpointApp', () => {
    it('matches by normalised app name (case / .app insensitive)', () => {
      expect(matchEndpointApp('ChatGPT.app')?.key).toBe('openai-chatgpt');
      expect(matchEndpointApp('cursor')?.key).toBe('cursor');
      expect(matchEndpointApp('LM Studio')?.key).toBe('lm-studio');
    });

    it('matches by bundle-id prefix', () => {
      expect(matchEndpointApp('Some Wrapper', 'com.openai.chat.helper')?.key).toBe(
        'openai-chatgpt',
      );
      expect(matchEndpointApp('x', 'com.anthropic.claudefordesktop')?.key).toBe(
        'anthropic-claude',
      );
    });

    it('matches Windows display names with install-scope / arch suffixes', () => {
      expect(matchEndpointApp('Cursor (User)')?.key).toBe('cursor');
      expect(matchEndpointApp('Ollama (64-bit)')?.key).toBe('ollama');
      expect(matchEndpointApp('LM Studio (Machine)')?.key).toBe('lm-studio');
    });

    it('returns null for non-AI apps', () => {
      expect(matchEndpointApp('Google Chrome')).toBeNull();
      expect(matchEndpointApp('Slack', 'com.tinyspeck.slackmacgap')).toBeNull();
    });
  });

  describe('matchOauthApp', () => {
    it('matches by exact + subdomain publisher domain', () => {
      expect(matchOauthApp({ appDomain: 'openai.com' })?.key).toBe('openai-chatgpt');
      expect(matchOauthApp({ appDomain: 'app.fireflies.ai' })?.key).toBe('fireflies-ai');
      expect(matchOauthApp({ appDomain: 'notion.so' })?.key).toBe('notion-ai');
    });

    it('does not match an unrelated domain', () => {
      expect(matchOauthApp({ appDomain: 'salesforce.com' })).toBeNull();
      // guards against naive substring matching
      expect(matchOauthApp({ appDomain: 'notopenai.com.evil.test' })).toBeNull();
    });
  });

  describe('matchBrowserExtension', () => {
    it('matches by Chrome Web Store extension id', () => {
      expect(
        matchBrowserExtension({ extensionId: 'kbfnbcaeplbcioakkpcpgfkobkghlhen' })?.key,
      ).toBe('grammarly');
    });

    it('matches real extension names by brand token', () => {
      expect(matchBrowserExtension({ name: 'Grammarly for Chrome' })?.key).toBe('grammarly');
      expect(matchBrowserExtension({ name: 'ChatGPT Sidebar' })?.key).toBe('openai-chatgpt');
      expect(matchBrowserExtension({ name: 'Perplexity - AI Companion' })?.key).toBe('perplexity');
    });

    it('returns null for an unrelated extension', () => {
      expect(
        matchBrowserExtension({
          extensionId: 'cjpalhdlnbpafiamejdnhcphjbkeiagm',
          name: 'uBlock Origin',
        }),
      ).toBeNull();
    });
  });

  it('getAiTool round-trips a known key', () => {
    expect(getAiTool('ollama')?.label).toBe('Ollama');
    expect(getAiTool('nope')).toBeUndefined();
  });
});
