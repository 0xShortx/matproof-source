/**
 * Hostname/identity normalization for browser auth profiles.
 *
 * `BrowserAuthProfile` is unique on (organizationId, hostname, loginIdentity),
 * so these functions decide when two connections are "the same account". They
 * have to be applied on every write path — a profile stored with a raw
 * "Console.AWS.amazon.com " would silently duplicate one stored as
 * "console.aws.amazon.com".
 */

/**
 * Extracts the comparable hostname from a URL: lowercased, with the root-zone
 * trailing dot dropped ("example.com." and "example.com" are the same host).
 *
 * Throws on a malformed URL rather than guessing — callers are storing this as
 * an identity key, so a silent fallback would create a junk profile.
 */
export function normalizeHostnameFromUrl(url: string): string {
  const parsed = new URL(url);
  return parsed.hostname.toLowerCase().replace(/\.$/, '');
}

/** Same as above, but null for input that isn't a usable URL. */
export function tryNormalizeHostnameFromUrl(url: string): string | null {
  try {
    return normalizeHostnameFromUrl(url);
  } catch {
    return null;
  }
}

/**
 * Login identities are compared case-insensitively and trimmed: vendors treat
 * "Malte@Example.com" and "malte@example.com" as one account, and a stray
 * trailing space from a paste should not fork the profile.
 *
 * Returns '' (not null) when absent, because the column is non-nullable and
 * participates in the unique constraint — an SSO handoff that never reveals a
 * username must still occupy exactly one slot per host.
 */
export function normalizeLoginIdentity(loginIdentity?: string | null): string {
  return loginIdentity?.trim().toLowerCase() ?? '';
}

export function defaultProfileDisplayName(hostname: string): string {
  return hostname;
}
