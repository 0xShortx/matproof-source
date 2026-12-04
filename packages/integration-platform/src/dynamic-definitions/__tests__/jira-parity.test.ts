import { afterEach, describe, expect, it } from 'bun:test';
import { interpretDeclarativeCheck } from '../../dsl';
import { runCheck } from '../../runtime/check-runner';
import { projectPermissionsCheck } from '../../manifests/jira/checks';
import type { CheckDefinition } from '../../dsl/types';
import type { IntegrationCheck, IntegrationManifest } from '../../types';
import { jira as jiraDefinition } from '../index';

/**
 * Parity between the hand-written Jira check and its declarative port.
 *
 * Both run against the same stubbed Jira, and their results must agree on what
 * matters to a customer: which project passed, which failed, at what severity,
 * and under what title. If the DSL cannot reproduce the TypeScript version, the
 * DSL is not ready to replace hand-written manifests.
 */

const INSTANCE = 'https://acme.atlassian.net';

const CREDENTIALS = {
  instanceUrl: INSTANCE,
  email: 'ops@acme.test',
  apiToken: 'fixture-token',
};

const PROJECTS = {
  values: [
    { id: '1', key: 'PUB', name: 'Public Project', projectTypeKey: 'software', isPrivate: false },
    { id: '2', key: 'SEC', name: 'Secured Project', projectTypeKey: 'software', isPrivate: false },
    { id: '3', key: 'PRIV', name: 'Private Project', projectTypeKey: 'software', isPrivate: true },
  ],
};

const SECURITY_LEVELS: Record<string, unknown> = {
  // Only SEC has security levels configured.
  '/project/SEC/securitylevel': {
    levels: [{ id: '10', name: 'Restricted', description: 'Internal only' }],
  },
  '/project/PUB/securitylevel': { levels: [] },
  '/project/PRIV/securitylevel': { levels: [] },
};

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

function stubJira() {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);

    if (url.includes('/project/search')) {
      return json(PROJECTS);
    }
    const match = Object.keys(SECURITY_LEVELS).find((key) => url.includes(key));
    if (match) return json(SECURITY_LEVELS[match]);

    return new Response(JSON.stringify({ error: 'not found' }), { status: 404 });
  }) as typeof fetch;
}

function json(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

const manifest = {
  id: 'jira',
  name: 'Jira',
  description: 'fixture',
  category: 'Development',
  logoUrl: 'https://example.test/logo.png',
  isActive: true,
  auth: { type: 'api_key', config: { in: 'header', name: 'Authorization', prefix: 'Basic ' } },
  baseUrl: 'https://api.atlassian.com',
  capabilities: ['checks'],
} as IntegrationManifest;

async function execute(check: IntegrationCheck) {
  stubJira();
  const run = await runCheck(check, {
    manifest,
    credentials: CREDENTIALS,
    connectionId: 'conn_fixture',
    organizationId: 'org_fixture',
  });
  return run.result!;
}

/** The customer-visible shape of a result, ordered so two runs can be compared. */
function summarise(result: {
  findings: Array<{ resourceId: string; title: string; severity: string }>;
  passingResults: Array<{ resourceId: string; title: string }>;
}) {
  return {
    passed: result.passingResults
      .map((p) => `${p.resourceId}|${p.title}`)
      .sort(),
    failed: result.findings
      .map((f) => `${f.resourceId}|${f.title}|${f.severity}`)
      .sort(),
  };
}

const dslCheck = interpretDeclarativeCheck({
  id: 'project_permissions',
  name: 'Project Permission Review',
  description: 'declarative port',
  definition: jiraDefinition.checks[0]!.definition as CheckDefinition,
  defaultSeverity: 'medium',
});

describe('Jira: hand-written against declarative', () => {
  it('produces the same passes and failures', async () => {
    const staticResult = await execute(projectPermissionsCheck);
    const dslResult = await execute(dslCheck);

    expect(summarise(dslResult)).toEqual(summarise(staticResult));
  });

  it('agrees that only the secured project passes', async () => {
    const staticResult = await execute(projectPermissionsCheck);

    expect(summarise(staticResult).passed).toEqual([
      'SEC|Security levels configured for Secured Project',
    ]);
  });

  it('keeps the lower severity for a private project in both versions', async () => {
    const staticResult = await execute(projectPermissionsCheck);
    const dslResult = await execute(dslCheck);

    const severityOf = (r: { findings: Array<{ resourceId: string; severity: string }> }) =>
      Object.fromEntries(r.findings.map((f) => [f.resourceId, f.severity]));

    expect(severityOf(staticResult)).toEqual({ PUB: 'medium', PRIV: 'low' });
    expect(severityOf(dslResult)).toEqual(severityOf(staticResult));
  });

  it('reports every failure with a remediation in both versions', async () => {
    const staticResult = await execute(projectPermissionsCheck);
    const dslResult = await execute(dslCheck);

    for (const result of [staticResult, dslResult]) {
      expect(result.findings.length).toBeGreaterThan(0);
      for (const finding of result.findings) {
        expect(finding.remediation.length).toBeGreaterThan(20);
      }
    }
  });
});
