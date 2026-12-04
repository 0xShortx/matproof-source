import { describe, expect, it } from 'bun:test';
import { runCheckAgainstFixture, runFixtures, type CheckFixture } from '../fixture-runner';
import type { DynamicIntegrationDefinition } from '../../dsl/types';

function definitionWith(checks: unknown[]): DynamicIntegrationDefinition {
  return {
    slug: 'acme-scanner',
    name: 'Acme Scanner',
    description: 'fixture',
    category: 'Security',
    logoUrl: 'https://img.logo.dev/acme.test',
    baseUrl: 'https://api.acme.test/v1',
    authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    checks,
  } as unknown as DynamicIntegrationDefinition;
}

const repoCheck = {
  checkSlug: 'secret_scanning',
  name: 'Secret scanning enabled',
  description: 'Every repository must scan pushes for committed secrets',
  defaultSeverity: 'high',
  definition: {
    steps: [
      { type: 'fetch', path: '/repos', as: 'repos', dataPath: 'data' },
      {
        type: 'forEach',
        collection: 'repos',
        itemAs: 'repo',
        resourceType: 'repository',
        resourceIdPath: 'repo.id',
        conditions: [{ field: 'repo.secretScanning', operator: 'truthy' }],
        onPass: {
          title: '{{repo.name}} scans for secrets',
          resourceType: 'repository',
          resourceId: '{{repo.id}}',
        },
        onFail: {
          title: '{{repo.name}} does not scan for secrets',
          resourceType: 'repository',
          resourceId: '{{repo.id}}',
          severity: 'high',
          remediation: 'Enable secret scanning in the repository settings.',
        },
      },
    ],
  },
};

/** One repo scanning, one not — a fixture that exercises both outcomes. */
const mixedFixture: CheckFixture = {
  checkSlug: 'secret_scanning',
  routes: [
    {
      urlContains: '/repos',
      body: {
        data: [
          { id: 'r1', name: 'api', secretScanning: true },
          { id: 'r2', name: 'legacy', secretScanning: false },
        ],
      },
    },
  ],
};

describe('runCheckAgainstFixture', () => {
  it('executes the check and reports both outcomes with the paths it called', async () => {
    const outcome = await runCheckAgainstFixture(definitionWith([repoCheck]), mixedFixture);

    expect(outcome.status).toBe('failed');
    expect(outcome.passed).toBe(1);
    expect(outcome.failed).toBe(1);
    // /v1 survives: see runtime/__tests__/resolve-url.test.ts
    expect(outcome.requested[0]).toBe('https://api.acme.test/v1/repos');
    expect(outcome.titles.passed).toEqual(['api scans for secrets']);
    expect(outcome.titles.failed).toEqual(['legacy does not scan for secrets']);
  });

  it('restores global fetch afterwards', async () => {
    const before = globalThis.fetch;
    await runCheckAgainstFixture(definitionWith([repoCheck]), mixedFixture);
    expect(globalThis.fetch).toBe(before);
  });

  it('reports a fixture that names a check the definition does not have', async () => {
    const outcome = await runCheckAgainstFixture(definitionWith([repoCheck]), {
      checkSlug: 'does_not_exist',
      routes: [],
    });

    expect(outcome.status).toBe('missing');
    expect(outcome.error).toContain('does_not_exist');
  });
});

describe('runFixtures', () => {
  it('reports no problems when a check both passes and fails', async () => {
    const report = await runFixtures(definitionWith([repoCheck]), [mixedFixture]);

    expect(report.problems).toEqual([]);
    expect(report.missingFixtures).toEqual([]);
  });

  it('rejects a check that never fails, because a broken tenant would look compliant', async () => {
    const allHealthy: CheckFixture = {
      checkSlug: 'secret_scanning',
      routes: [
        { urlContains: '/repos', body: { data: [{ id: 'r1', name: 'api', secretScanning: true }] } },
      ],
    };

    const report = await runFixtures(definitionWith([repoCheck]), [allHealthy]);

    expect(report.problems).toContain(
      'secret_scanning: never failed, so a broken tenant would look compliant',
    );
  });

  it('rejects a check that never passes, because a healthy tenant would fail', async () => {
    const allBroken: CheckFixture = {
      checkSlug: 'secret_scanning',
      routes: [
        {
          urlContains: '/repos',
          body: { data: [{ id: 'r2', name: 'legacy', secretScanning: false }] },
        },
      ],
    };

    const report = await runFixtures(definitionWith([repoCheck]), [allBroken]);

    expect(report.problems).toContain(
      'secret_scanning: never passed, so a healthy tenant would fail',
    );
  });

  it('names every check that has no fixture at all', async () => {
    const second = { ...repoCheck, checkSlug: 'branch_protection' };

    const report = await runFixtures(definitionWith([repoCheck, second]), [mixedFixture]);

    expect(report.missingFixtures).toEqual(['branch_protection']);
    expect(report.problems).toContain(
      'branch_protection: no fixture, so this check has never been executed',
    );
  });

  it('reports a check that reads a field the API never returns', async () => {
    // The definition looks fine and the fixture answers, but the field name is
    // wrong, so nothing matches. This is the failure a schema check cannot catch.
    const wrongField: CheckFixture = {
      checkSlug: 'secret_scanning',
      routes: [
        {
          urlContains: '/repos',
          body: { data: [{ id: 'r1', name: 'api', secret_scanning: true }] },
        },
      ],
    };

    const report = await runFixtures(definitionWith([repoCheck]), [wrongField]);

    expect(report.problems).toContain(
      'secret_scanning: never passed, so a healthy tenant would fail',
    );
  });

  it('reports a check that calls a path the fixture does not serve', async () => {
    const wrongPath = {
      ...repoCheck,
      definition: {
        steps: [{ type: 'fetch', path: '/repositories', as: 'repos', dataPath: 'data' }],
      },
    };

    const report = await runFixtures(definitionWith([wrongPath]), [mixedFixture]);

    // Every path is requested, so the run is recorded, but it proves nothing.
    expect(report.problems.some((p) => p.includes('never passed'))).toBe(true);
  });
});
