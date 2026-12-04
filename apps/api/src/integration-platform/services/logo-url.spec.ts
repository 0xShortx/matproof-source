import { normaliseLogoUrl } from './dynamic-manifest-builder';

/**
 * logo.dev returns a broken image without a publishable token. Code manifests get
 * one from getLogoDev(); authored JSON had no such helper, so every authored
 * integration rendered with a broken logo in the customer's integrations list.
 */
describe('normaliseLogoUrl', () => {
  it('adds the token a bare logo.dev URL is missing', () => {
    const out = normaliseLogoUrl('https://img.logo.dev/cloudflare.com');

    expect(out).toContain('img.logo.dev/cloudflare.com');
    expect(out).toContain('token=');
  });

  it('leaves an existing token alone', () => {
    const withToken = 'https://img.logo.dev/hetzner.com?token=pk_custom';

    expect(normaliseLogoUrl(withToken)).toBe(withToken);
  });

  it('does not touch a logo hosted anywhere else', () => {
    const own = 'https://matproof.com/logos/acme.png';

    expect(normaliseLogoUrl(own)).toBe(own);
  });

  it('returns an unparseable value unchanged rather than throwing', () => {
    expect(normaliseLogoUrl('img.logo.dev/no-scheme')).toBe('img.logo.dev/no-scheme');
  });
});
