import { afterEach, describe, expect, it } from 'bun:test';
import { interpretDeclarativeCheck } from '../../dsl';
import { runCheck } from '../../runtime/check-runner';
import type { CheckDefinition } from '../../dsl/types';
import type { IntegrationManifest } from '../../types';
import { cloudflare, sentry, tailscale } from '../index';

/**
 * Runs each authored definition against a stubbed vendor API.
 *
 * The fixtures encode what we believe each API returns, taken from its public
 * documentation. They prove the DSL is wired correctly — the paths it calls, the
 * fields it reads, the results it produces. They do NOT prove the field names are
 * right. Only a real tenant does that, which is why every definition ships with
 * isActive: false.
 */

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

/** Serve canned JSON per URL substring, and record every URL requested. */
function stubApi(routes: Record<string, unknown>) {
  const requested: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requested.push(url);

    const match = Object.keys(routes).find((key) => url.includes(key));
    if (!match) {
      return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
    }
    return new Response(JSON.stringify(routes[match]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  return requested;
}

function manifestFor(definition: { slug: string; baseUrl: string }): IntegrationManifest {
  return {
    id: definition.slug,
    name: definition.slug,
    description: 'fixture',
    category: 'Security',
    logoUrl: 'https://example.test/logo.png',
    isActive: true,
    auth: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    baseUrl: definition.baseUrl,
    capabilities: ['checks'],
  } as IntegrationManifest;
}

async function run(
  definition: { slug: string; baseUrl: string; checks: readonly unknown[] },
  checkSlug: string,
  variables: Record<string, string> = {},
) {
  const raw = (definition.checks as Array<Record<string, unknown>>).find(
    (c) => c.checkSlug === checkSlug,
  );
  if (!raw) throw new Error(`No check "${checkSlug}" in ${definition.slug}`);

  const check = interpretDeclarativeCheck({
    id: raw.checkSlug as string,
    name: raw.name as string,
    description: raw.description as string,
    definition: raw.definition as CheckDefinition,
    defaultSeverity: raw.defaultSeverity as never,
  });

  return runCheck(check, {
    manifest: manifestFor(definition),
    credentials: { apiKey: 'fixture-token' },
    variables,
    connectionId: 'conn_fixture',
    organizationId: 'org_fixture',
  });
}

describe('cloudflare', () => {
  const zones = {
    result: [
      { id: 'zone_ok', name: 'good.example' },
      { id: 'zone_bad', name: 'bad.example' },
    ],
  };

  it('passes the zone that forces HTTPS and fails the one that does not', async () => {
    const requested = stubApi({
      '/zones/zone_ok/settings/always_use_https': { result: { value: 'on' } },
      '/zones/zone_bad/settings/always_use_https': { result: { value: 'off' } },
      '/zones': zones,
    });

    const result = await run(cloudflare, 'always_use_https');

    expect(requested.some((u) => u.includes('/zones/zone_ok/settings/always_use_https'))).toBe(
      true,
    );
    expect(result.result?.passingResults.map((p) => p.resourceId)).toEqual(['zone_ok']);
    expect(result.result?.findings.map((f) => f.resourceId)).toEqual(['zone_bad']);
    expect(result.result?.findings[0]?.title).toBe('bad.example serves plain HTTP');
    expect(result.result?.findings[0]?.severity).toBe('high');
  });

  it('accepts TLS 1.3 as well as 1.2, and rejects 1.0', async () => {
    stubApi({
      '/zones/zone_ok/settings/min_tls_version': { result: { value: '1.3' } },
      '/zones/zone_bad/settings/min_tls_version': { result: { value: '1.0' } },
      '/zones': zones,
    });

    const result = await run(cloudflare, 'min_tls_version');

    expect(result.result?.passingResults[0]?.title).toBe('good.example requires TLS 1.3');
    expect(result.result?.findings.map((f) => f.resourceId)).toEqual(['zone_bad']);
  });

  it('treats a zone whose DNSSEC lookup fails as failing, not as passing', async () => {
    // onError: skip leaves the value unset, so the condition cannot match.
    // A lookup we could not perform must never be reported as compliant.
    stubApi({ '/zones': zones });

    const result = await run(cloudflare, 'dnssec_enabled');

    expect(result.result?.passingResults.length).toBe(0);
    expect(result.result?.findings.length).toBe(2);
  });

  it('reports the account member without a second factor', async () => {
    const requested = stubApi({
      '/accounts/acct_1/members': {
        result: [
          {
            id: 'mem_1',
            user: { email: 'ok@example.com', two_factor_authentication_enabled: true },
          },
          {
            id: 'mem_2',
            user: { email: 'risky@example.com', two_factor_authentication_enabled: false },
          },
        ],
      },
    });

    const result = await run(cloudflare, 'members_two_factor', { account_id: 'acct_1' });

    expect(requested.some((u) => u.includes('/accounts/acct_1/members'))).toBe(true);
    expect(result.result?.findings[0]?.title).toBe('risky@example.com has no second factor');
    expect(result.result?.findings[0]?.severity).toBe('critical');
    expect(result.result?.passingResults[0]?.resourceId).toBe('mem_1');
  });
});

describe('sentry', () => {
  it('passes when the organisation enforces two-factor authentication', async () => {
    stubApi({ '/organizations/acme/': { slug: 'acme', require2FA: true } });

    const result = await run(sentry, 'org_requires_two_factor', { org_slug: 'acme' });

    expect(result.result?.findings.length).toBe(0);
    expect(result.result?.passingResults[0]?.title).toBe(
      'acme enforces two-factor authentication',
    );
  });

  it('fails when the organisation leaves it to each member', async () => {
    stubApi({ '/organizations/acme/': { slug: 'acme', require2FA: false } });

    const result = await run(sentry, 'org_requires_two_factor', { org_slug: 'acme' });

    expect(result.result?.findings[0]?.title).toBe(
      'acme does not enforce two-factor authentication',
    );
    expect(result.result?.findings[0]?.severity).toBe('high');
  });

  it('skips pending invitations and judges only active members', async () => {
    stubApi({
      '/organizations/acme/members/': [
        { id: 'm1', email: 'ok@acme.test', pending: false, user: { has2fa: true } },
        { id: 'm2', email: 'no2fa@acme.test', pending: false, user: { has2fa: false } },
        { id: 'm3', email: 'invited@acme.test', pending: true, user: null },
      ],
    });

    const result = await run(sentry, 'members_have_two_factor', { org_slug: 'acme' });

    const touched = [
      ...(result.result?.passingResults.map((p) => p.resourceId) ?? []),
      ...(result.result?.findings.map((f) => f.resourceId) ?? []),
    ];
    expect(touched).not.toContain('m3');
    expect(result.result?.findings.map((f) => f.resourceId)).toEqual(['m2']);
  });
});

describe('tailscale', () => {
  const devices = {
    devices: [
      { id: 'dev_ok', name: 'laptop-01', keyExpiryDisabled: false, updateAvailable: false },
      { id: 'dev_bad', name: 'server-01', keyExpiryDisabled: true, updateAvailable: true },
    ],
  };

  it('reports the device whose key never expires', async () => {
    const requested = stubApi({ '/tailnet/example.com/devices': devices });

    const result = await run(tailscale, 'device_key_expiry_enabled', {
      tailnet: 'example.com',
    });

    expect(requested[0]).toContain('/tailnet/example.com/devices');
    expect(result.result?.findings[0]?.title).toBe('server-01 never loses access');
    expect(result.result?.findings[0]?.severity).toBe('high');
    expect(result.result?.passingResults[0]?.resourceId).toBe('dev_ok');
  });

  it('reports the device with a pending client update', async () => {
    stubApi({ '/tailnet/example.com/devices': devices });

    const result = await run(tailscale, 'device_updates_applied', { tailnet: 'example.com' });

    expect(result.result?.findings.map((f) => f.resourceId)).toEqual(['dev_bad']);
    expect(result.result?.findings[0]?.severity).toBe('medium');
  });
});
