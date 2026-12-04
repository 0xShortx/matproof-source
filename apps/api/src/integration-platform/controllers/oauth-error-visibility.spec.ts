import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * What Cyberfy saw for three weeks, and why nobody could act on it.
 *
 * Eleven connect attempts failed. Every row in `integration_oauth_errors` reads
 * `token_exchange_failed | Token exchange failed: 401`, filed under provider
 * "unknown". Microsoft had answered `AADSTS7000215: Invalid client secret
 * provided` every single time — our own stored secret was wrong — and the
 * callback threw away both facts: the body, and which provider it was.
 *
 * These assertions read source rather than boot Nest, because the invariant is
 * structural: never discard what the provider told you, and never lose the
 * provider's name on the way to the error log.
 */
function code(path: string): string {
  return readFileSync(path, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const source = code(join(__dirname, 'oauth.controller.ts'));

describe('OAuth failure visibility', () => {
  it('never throws a bare status code on token exchange', () => {
    // The exact string that cost three weeks.
    expect(source).not.toMatch(
      /throw new Error\(\s*`Token exchange failed: \$\{response\.status\}`\s*\)/,
    );
    expect(source).toMatch(/describeTokenError\(errorBody\)/);
  });

  it('parses the provider envelope rather than dumping the raw body', () => {
    expect(source).toMatch(/error_description/);
    // Bodies can be HTML error pages; an unbounded slice would end up in a
    // redirect URL.
    expect(source).toMatch(/slice\(0, 300\)/);
  });

  it('names the provider on the error redirects that know it', () => {
    const redirects = source.match(/provider: oauthState\.providerSlug/g) ?? [];
    // Success, expired state, and token exchange failure. The earlier two paths
    // have no state row yet, so they genuinely cannot know the provider.
    expect(redirects.length).toBeGreaterThanOrEqual(3);
  });
});
