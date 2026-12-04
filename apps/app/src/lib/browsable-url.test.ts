import { describe, expect, it } from 'vitest';
import { toBrowsableUrl } from './browsable-url';

describe('toBrowsableUrl', () => {
  it('adds https to a bare hostname — the case that produced a 400', () => {
    expect(toBrowsableUrl('console.hetzner.cloud')).toBe('https://console.hetzner.cloud/');
  });

  it('leaves an explicit scheme alone, including http', () => {
    expect(toBrowsableUrl('https://github.com')).toBe('https://github.com/');
    expect(toBrowsableUrl('http://example.com')).toBe('http://example.com/');
  });

  it('preserves path, query and port', () => {
    expect(toBrowsableUrl('console.aws.amazon.com/iam?x=1')).toBe(
      'https://console.aws.amazon.com/iam?x=1',
    );
    expect(toBrowsableUrl('example.com:8443/a')).toBe('https://example.com:8443/a');
  });

  it('trims surrounding whitespace from a paste', () => {
    expect(toBrowsableUrl('  console.neon.tech  ')).toBe('https://console.neon.tech/');
  });

  it('rejects a wrong scheme instead of rewriting it, so the mistake is visible', () => {
    expect(toBrowsableUrl('ftp://example.com')).toBeNull();
    expect(toBrowsableUrl('javascript:alert(1)')).toBeNull();
    expect(toBrowsableUrl('file:///etc/passwd')).toBeNull();
  });

  it('rejects empty and unusable input', () => {
    expect(toBrowsableUrl('')).toBeNull();
    expect(toBrowsableUrl('   ')).toBeNull();
    expect(toBrowsableUrl('https://')).toBeNull();
  });

  it('does not itself allow private hosts through — the API still guards those', () => {
    // Coercion is about the scheme only. These become valid URLs here and are
    // then refused by the API's SSRF check, which is where that decision belongs.
    expect(toBrowsableUrl('localhost:3000')).toBe('https://localhost:3000/');
  });

  it('output always survives new URL(), which the save path depends on', () => {
    for (const input of ['console.hetzner.cloud', 'example.com:8443/a', 'http://example.com']) {
      const out = toBrowsableUrl(input);
      expect(out).not.toBeNull();
      expect(() => new URL(out as string)).not.toThrow();
    }
  });
});

describe('toBrowsableUrl — host:port must not be mistaken for a scheme', () => {
  it('treats a numeric suffix as a port, not a scheme', () => {
    // A scheme may contain dots, so "example.com:8443" parses as scheme
    // "example.com:" under a naive regex and gets rejected.
    expect(toBrowsableUrl('example.com:8443')).toBe('https://example.com:8443/');
    expect(toBrowsableUrl('localhost:3000/admin')).toBe('https://localhost:3000/admin');
  });

  it('still honours non-hierarchical schemes so they are refused, not rewritten', () => {
    expect(toBrowsableUrl('mailto:a@b.com')).toBeNull();
    expect(toBrowsableUrl('data:text/html,x')).toBeNull();
  });
});
