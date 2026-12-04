import { afterEach, describe, expect, it } from 'bun:test';
import { interpretDeclarativeCheck } from '../../dsl';
import { runCheck } from '../check-runner';
import type { CheckDefinition } from '../../dsl/types';
import type { IntegrationCheck, IntegrationManifest } from '../../types';

/**
 * A check that observes nothing must not report compliance.
 *
 * This is the failure mode that hid both bugs found during the port. A wrong
 * dataPath, a token missing a scope, a renamed field, an API that returns an
 * empty envelope — each ends with zero passes and zero findings. Reporting that
 * as "success" turns every one of them into a green tick on a compliance report.
 *
 * The rule: a check must record at least one observation before it may make a
 * claim. A well-written check handles the genuinely empty case itself, by
 * emitting a pass that says so — the Jira manifest does exactly that with
 * "No projects found".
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

function checkOver(collectionPath: string, dataPath: string): IntegrationCheck {
  return interpretDeclarativeCheck({
    id: 'resources_ok',
    name: 'Resources are configured',
    description: 'fixture',
    defaultSeverity: 'high',
    definition: {
      steps: [
        { type: 'fetch', path: '/things', as: 'things', dataPath },
        {
          type: 'forEach',
          collection: collectionPath,
          itemAs: 'thing',
          resourceType: 'thing',
          resourceIdPath: 'thing.id',
          conditions: [{ field: 'thing.ok', operator: 'truthy' }],
          onPass: { title: 'ok', resourceType: 'thing', resourceId: '{{thing.id}}' },
          onFail: {
            title: 'not ok',
            resourceType: 'thing',
            resourceId: '{{thing.id}}',
            severity: 'high',
            remediation: 'Fix it.',
          },
        },
      ],
    } as CheckDefinition,
  });
}

async function run(check: IntegrationCheck) {
  return runCheck(check, {
    manifest,
    credentials: { apiKey: 'fixture' },
    connectionId: 'conn_fixture',
    organizationId: 'org_fixture',
  });
}

describe('a check that observes nothing', () => {
  it('is inconclusive when the dataPath does not match the response', async () => {
    // The API answers, but "result" is not where the array lives.
    serve({ data: [{ id: 't1', ok: true }] });

    const result = await run(checkOver('things', 'result'));

    expect(result.result?.summary.totalChecked).toBe(0);
    expect(result.status).toBe('inconclusive');
  });

  it('is inconclusive when the API returns an empty list', async () => {
    // A token without the right scope often returns an empty list, not a 403.
    serve({ data: [] });

    const result = await run(checkOver('things', 'data'));

    expect(result.status).toBe('inconclusive');
  });

  it('is inconclusive when the collection name is wrong', async () => {
    serve({ data: [{ id: 't1', ok: true }] });

    const result = await run(checkOver('nonexistent', 'data'));

    expect(result.status).toBe('inconclusive');
  });

  it('still reports success when it actually observed something', async () => {
    serve({ data: [{ id: 't1', ok: true }] });

    const result = await run(checkOver('things', 'data'));

    expect(result.status).toBe('success');
    expect(result.result?.passingResults.length).toBe(1);
  });

  it('still reports failed when it found a real problem', async () => {
    serve({ data: [{ id: 't1', ok: false }] });

    const result = await run(checkOver('things', 'data'));

    expect(result.status).toBe('failed');
  });

  it('leaves a thrown check as an error, not as inconclusive-by-emptiness', async () => {
    const thrower: IntegrationCheck = {
      id: 'boom',
      name: 'boom',
      description: 'fixture',
      run: async () => {
        throw new Error('vendor returned 500');
      },
    };

    const result = await run(thrower);

    expect(result.status).toBe('error');
    expect(result.error).toContain('vendor returned 500');
  });
});
