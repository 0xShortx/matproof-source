// Manual JWKS fetch + local set construction.
//
// Workaround for a Bun bug: jose's `createRemoteJWKSet` resolves to its
// `dist/browser/runtime/fetch_jwks.js` variant under Bun, and that variant's
// fetch fails intermittently against Cloudflare-fronted issuers (we see
// "Expected 200 OK from JSON Web Key Set HTTP response" even though the same
// URL responds 200 to bun's native fetch).
//
// We bypass it by fetching JWKS ourselves with global fetch and feeding the
// keys to jose's `createLocalJWKSet` (pure-JS, no fetch involvement).

import { createLocalJWKSet, type JWK, type JWTPayload, type JWTVerifyOptions } from 'jose';

interface CachedJWKS {
  keys: JWK[];
  fetchedAt: number;
}

const cache = new Map<string, CachedJWKS>();
const CACHE_TTL_MS = 60_000; // 1 min

async function fetchJwks(jwksUrl: string): Promise<JWK[]> {
  const resp = await fetch(jwksUrl, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8_000),
  });
  if (!resp.ok) {
    throw new Error(`JWKS fetch ${jwksUrl} returned ${resp.status}`);
  }
  const body = await resp.json() as { keys?: JWK[] };
  if (!Array.isArray(body.keys)) {
    throw new Error(`JWKS at ${jwksUrl} returned no keys array`);
  }
  return body.keys;
}

/**
 * Returns a key resolver function that jose's jwtVerify can use.
 * Caches keys for 60s; on `kid` miss, refetches once with cache bypass.
 */
export async function getJwksResolver(jwksUrl: string, opts: { force?: boolean } = {}) {
  const cached = cache.get(jwksUrl);
  if (!opts.force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return createLocalJWKSet({ keys: cached.keys });
  }
  const keys = await fetchJwks(jwksUrl);
  cache.set(jwksUrl, { keys, fetchedAt: Date.now() });
  return createLocalJWKSet({ keys });
}

/** Exported for tests. */
export function _clearJwksCache() {
  cache.clear();
}
