import {
  defaultProfileDisplayName,
  normalizeHostnameFromUrl,
  normalizeLoginIdentity,
  tryNormalizeHostnameFromUrl,
} from './browserbase-url';

describe('normalizeHostnameFromUrl', () => {
  it('extracts the hostname without scheme, port, path or query', () => {
    expect(
      normalizeHostnameFromUrl(
        'https://console.aws.amazon.com:443/iam?tab=users',
      ),
    ).toBe('console.aws.amazon.com');
  });

  it('lowercases, so a pasted mixed-case URL matches the stored profile', () => {
    expect(normalizeHostnameFromUrl('https://Console.AWS.Amazon.com/')).toBe(
      'console.aws.amazon.com',
    );
  });

  it('drops the root-zone trailing dot', () => {
    expect(normalizeHostnameFromUrl('https://example.com./login')).toBe(
      'example.com',
    );
  });

  it('keeps distinct subdomains distinct — they are different tenants', () => {
    expect(normalizeHostnameFromUrl('https://acme.okta.com')).not.toBe(
      normalizeHostnameFromUrl('https://globex.okta.com'),
    );
  });

  // Identity keys must not be guessed at: a junk profile is worse than an error.
  it('throws on input that is not a URL', () => {
    expect(() => normalizeHostnameFromUrl('console.aws.amazon.com')).toThrow();
    expect(() => normalizeHostnameFromUrl('')).toThrow();
  });
});

describe('tryNormalizeHostnameFromUrl', () => {
  it('returns null instead of throwing', () => {
    expect(tryNormalizeHostnameFromUrl('not a url')).toBeNull();
    expect(tryNormalizeHostnameFromUrl('https://ok.example.com')).toBe(
      'ok.example.com',
    );
  });
});

describe('normalizeLoginIdentity', () => {
  it('lowercases and trims so one account maps to one profile', () => {
    expect(normalizeLoginIdentity('  Malte@Example.com ')).toBe(
      'malte@example.com',
    );
  });

  it('returns empty string for absent identity, never null', () => {
    // The column is non-nullable and part of the unique key: an SSO handoff
    // that never reveals a username still occupies exactly one slot per host.
    expect(normalizeLoginIdentity(undefined)).toBe('');
    expect(normalizeLoginIdentity(null)).toBe('');
    expect(normalizeLoginIdentity('   ')).toBe('');
  });
});

describe('defaultProfileDisplayName', () => {
  it('falls back to the hostname', () => {
    expect(defaultProfileDisplayName('console.aws.amazon.com')).toBe(
      'console.aws.amazon.com',
    );
  });
});
