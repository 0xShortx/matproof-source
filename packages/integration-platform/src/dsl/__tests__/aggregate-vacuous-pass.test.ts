import { afterEach, describe, expect, it } from 'bun:test';
import { interpretDeclarativeCheck } from '../index';
import { runCheck } from '../../runtime/check-runner';
import type { CheckDefinition } from '../types';
import type { IntegrationManifest } from '../../types';

/**
 * "Zero bad things out of zero things" is not compliance.
 *
 * An aggregate like countWhere(mfaDisabled) == 0 passes trivially when the
 * collection is empty, which is what a wrong path or a token missing a scope
 * produces. The check would report a clean result having examined nothing.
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

function serve(body: unknown) {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })) as unknown as typeof fetch;
}

const check = interpretDeclarativeCheck({
  id: 'no_users_without_mfa',
  name: 'No user is missing MFA',
  description: 'fixture',
  defaultSeverity: 'critical',
  definition: {
    steps: [
      { type: 'fetch', path: '/users', as: 'users', dataPath: 'data' },
      {
        type: 'aggregate',
        collection: 'users',
        operation: 'countWhere',
        filter: { field: 'mfa', operator: 'falsy' },
        condition: { operator: 'eq', value: 0 },
        onPass: {
          title: 'Every user has MFA',
          resourceType: 'organization',
          resourceId: 'org',
        },
        onFail: {
          title: 'Users are missing MFA',
          resourceType: 'organization',
          resourceId: 'org',
          severity: 'critical',
          remediation: 'Enforce MFA for every member.',
        },
      },
    ],
  } as CheckDefinition,
});

async function run() {
  return runCheck(check, {
    manifest,
    credentials: { apiKey: 'fixture' },
    connectionId: 'conn_fixture',
    organizationId: 'org_fixture',
  });
}

describe('aggregate over an empty collection', () => {
  it('does not pass when the API returned no users', async () => {
    serve({ data: [] });

    const result = await run();

    expect(result.result?.passingResults.length).toBe(0);
    expect(result.status).toBe('inconclusive');
  });

  it('does not pass when the dataPath is wrong', async () => {
    serve({ items: [{ id: 'u1', mfa: true }] });

    const result = await run();

    expect(result.status).toBe('inconclusive');
  });

  it('still passes when every user really does have MFA', async () => {
    serve({ data: [{ id: 'u1', mfa: true }, { id: 'u2', mfa: true }] });

    const result = await run();

    expect(result.status).toBe('success');
    expect(result.result?.passingResults[0]?.title).toBe('Every user has MFA');
  });

  it('still fails when a user is missing MFA', async () => {
    serve({ data: [{ id: 'u1', mfa: true }, { id: 'u2', mfa: false }] });

    const result = await run();

    expect(result.status).toBe('failed');
    expect(result.result?.findings[0]?.severity).toBe('critical');
  });
});
