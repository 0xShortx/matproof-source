/**
 * Coerces what a person types into a URL the API will accept.
 *
 * The API deliberately validates with `new URL(value)` plus an http(s)-only
 * check (SSRF guard), so a bare "console.hetzner.cloud" is rejected — `new URL`
 * throws without a scheme. That is correct for the API; it is hostile at the UI
 * boundary, where typing a hostname is the obvious thing to do. Worse, the
 * rejection surfaced as "The provided URL is not allowed", which reads like the
 * site is blocked rather than "add https://".
 *
 * The same coercion has to happen before `normalizeHostnameFromUrl` on the save
 * path, which also uses `new URL` and would otherwise throw on the very input
 * the user just successfully signed in with.
 *
 * Returns null rather than throwing, so callers surface one clear message
 * instead of an exception.
 */
export function toBrowsableUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // A scheme-looking prefix is honoured as typed, so a wrong scheme is reported
  // rather than silently rewritten — "ftp://x" is a mistake worth surfacing,
  // not something to quietly turn into https.
  //
  // The subtlety is that `host:port` also looks like `scheme:rest`, because a
  // scheme may contain dots — a naive /^[a-z][a-z0-9+.-]*:/ treats
  // "example.com:8443" as the scheme "example.com:" and rejects it. So:
  //   - "scheme://…"          -> a real hierarchical URL, honour it
  //   - "scheme:<non-digit>…" -> javascript:, mailto:, data:, honour it (and it
  //                              will then be refused by the protocol check)
  //   - "host:<digits>…"      -> a port, not a scheme, so prepend https
  const hasScheme =
    /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /^[a-z][a-z0-9+.-]*:(?![0-9])/i.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  // `new URL('https://')` parses with an empty hostname; reject it explicitly.
  if (!parsed.hostname) return null;

  return parsed.toString();
}
