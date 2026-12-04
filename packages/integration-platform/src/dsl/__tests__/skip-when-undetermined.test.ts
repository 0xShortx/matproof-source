import { afterEach, describe, expect, it } from 'bun:test';
import { interpretDeclarativeCheck } from '../index';
import { runCheck } from '../../runtime/check-runner';
import type { CheckDefinition } from '../types';
import type { IntegrationManifest } from '../../types';

/**
 * A resource whose detail we could not fetch must not be reported as failing.
 *
 * Found against the real Cloudflare API: the token lacked DNSSEC read, every
 * per-zone fetch returned 403, and the check reported "DNSSEC is not active" for
 * 36 domains. All 36 were false findings — a permission problem presented to the
 * customer as a compliance failure.
 *
 * This is the mirror of reporting compliance from nothing, and just as wrong.
 */

const manifest = {
  id: 'fixture',
  name: 'Fixture',
  description: 'fixture',
  category: 'Security',
  logoUrl: 'https://example.test/logo.png',
  isActive: true,
  auth: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
  baseUrl: 'https://api.example.test',
  capabilities: ['checks'],
} as IntegrationManifest;

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

/** Zones list succeeds; the per-zone detail returns whatever `detailStatus` says. */
function serve(detailStatus: number, detailBody: unknown = {}) {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes('/detail')) {
      return new Response(JSON.stringify(detailBody), {
        status: detailStatus,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(
      JSON.stringify({ result: [{ id: 'z1', name: 'one.example' }, { id: 'z2', name: 'two.example' }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }) as unknown as typeof fetch;
}

function buildCheck(withGuard: boolean) {
  const forEach: Record<string, unknown> = {
    type: 'forEach',
    collection: 'zones',
    itemAs: 'zone',
    resourceType: 'zone',
    resourceIdPath: 'zone.id',
    steps: [
      { type: 'fetch', path: '/zones/{{zone.id}}/detail', as: 'setting', dataPath: 'result', onError: 'skip' },
    ],
    conditions: [{ field: 'setting.value', operator: 'eq', value: 'on' }],
    onPass: { title: '{{zone.name}} ok', resourceType: 'zone', resourceId: '{{zone.id}}' },
    onFail: {
      title: '{{zone.name}} not ok',
      resourceType: 'zone',
      resourceId: '{{zone.id}}',
      severity: 'high',
      remediation: 'Turn it on.',
    },
  };
  if (withGuard) forEach.skipWhen = { field: 'setting', operator: 'notExists' };

  return interpretDeclarativeCheck({
    id: 'zone_setting',
    name: 'Zone setting is on',
    description: 'fixture',
    defaultSeverity: 'high',
    definition: {
      steps: [
        { type: 'fetch', path: '/zones', as: 'zones', dataPath: 'result' },
        forEach,
      ],
    } as unknown as CheckDefinition,
  });
}

async function run(withGuard: boolean) {
  return runCheck(buildCheck(withGuard), {
    manifest,
    credentials: { api_key: 'fixture' },
    connectionId: 'conn_fixture',
    organizationId: 'org_fixture',
  });
}

describe('a per-item detail fetch that fails', () => {
  it('without the guard, reports every zone as non-compliant — the bug', async () => {
    serve(403, { errors: [{ message: 'Forbidden' }] });

    const result = await run(false);

    expect(result.result?.findings.length).toBe(2);
    expect(result.status).toBe('failed');
  });

  it('with the guard, claims nothing and the run is held', async () => {
    serve(403, { errors: [{ message: 'Forbidden' }] });

    const result = await run(true);

    expect(result.result?.findings.length).toBe(0);
    expect(result.result?.passingResults.length).toBe(0);
    expect(result.status).toBe('inconclusive');
  });

  it('still judges the zones it could read', async () => {
    serve(200, { result: { value: 'on' } });

    const result = await run(true);

    expect(result.status).toBe('success');
    expect(result.result?.passingResults.length).toBe(2);
  });

  it('still reports a real misconfiguration', async () => {
    serve(200, { result: { value: 'off' } });

    const result = await run(true);

    expect(result.status).toBe('failed');
    expect(result.result?.findings[0]?.title).toBe('one.example not ok');
  });
});
