import { interpretDeclarativeCheck } from '../dsl';
import type { CheckDefinition, DynamicIntegrationDefinition } from '../dsl/types';
import { runCheck } from '../runtime/check-runner';
import type { IntegrationManifest } from '../types';

/**
 * Runs an authored definition against canned API responses.
 *
 * This is the gate between "the JSON is valid" and "the check works". A
 * definition can satisfy every schema rule and still call the wrong path, read a
 * field that does not exist, or pass every resource because a condition never
 * matches. Only executing it shows that.
 *
 * What it cannot show is whether the field names are right. The fixtures are
 * written from the vendor's documentation, so they agree with the definition by
 * construction. Real credentials remain the only proof.
 */

export interface FixtureRoute {
  /** Substring of the request URL this response answers. */
  urlContains: string;
  /** JSON body to return. */
  body: unknown;
  status?: number;
}

export interface CheckFixture {
  checkSlug: string;
  /** Variables the check declares, e.g. { account_id: 'acct_1' }. */
  variables?: Record<string, string>;
  credentials?: Record<string, string>;
  /** Responses for a run where at least one resource passes. */
  routes: FixtureRoute[];
}

export interface CheckOutcome {
  checkSlug: string;
  status: string;
  passed: number;
  failed: number;
  /** URLs the check actually requested, in order. */
  requested: string[];
  titles: { passed: string[]; failed: string[] };
  error?: string;
}

export interface FixtureReport {
  slug: string;
  outcomes: CheckOutcome[];
  /** Checks with no fixture. Each is an untested check. */
  missingFixtures: string[];
  problems: string[];
}

function stub(routes: FixtureRoute[]): { restore: () => void; requested: string[] } {
  const original = globalThis.fetch;
  const requested: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requested.push(url);

    const route = routes.find((r) => url.includes(r.urlContains));
    if (!route) {
      return new Response(JSON.stringify({ error: 'no fixture for this path' }), {
        status: 404,
      });
    }
    return new Response(JSON.stringify(route.body), {
      status: route.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  return { restore: () => void (globalThis.fetch = original), requested };
}

function manifestFor(definition: DynamicIntegrationDefinition): IntegrationManifest {
  return {
    id: definition.slug,
    name: definition.name,
    description: definition.description,
    category: definition.category,
    logoUrl: definition.logoUrl,
    isActive: true,
    auth: definition.authConfig,
    baseUrl: definition.baseUrl,
    capabilities: ['checks'],
  } as unknown as IntegrationManifest;
}

/** Execute one check against one fixture. */
export async function runCheckAgainstFixture(
  definition: DynamicIntegrationDefinition,
  fixture: CheckFixture,
): Promise<CheckOutcome> {
  const raw = definition.checks.find((c) => c.checkSlug === fixture.checkSlug);
  if (!raw) {
    return {
      checkSlug: fixture.checkSlug,
      status: 'missing',
      passed: 0,
      failed: 0,
      requested: [],
      titles: { passed: [], failed: [] },
      error: `Definition has no check "${fixture.checkSlug}"`,
    };
  }

  const check = interpretDeclarativeCheck({
    id: raw.checkSlug,
    name: raw.name,
    description: raw.description,
    definition: raw.definition as CheckDefinition,
    defaultSeverity: raw.defaultSeverity,
  });

  const { restore, requested } = stub(fixture.routes);
  try {
    const run = await runCheck(check, {
      manifest: manifestFor(definition),
      credentials: fixture.credentials ?? { apiKey: 'fixture-token' },
      variables: fixture.variables,
      connectionId: 'conn_fixture',
      organizationId: 'org_fixture',
    });

    return {
      checkSlug: fixture.checkSlug,
      status: run.status,
      passed: run.result?.passingResults.length ?? 0,
      failed: run.result?.findings.length ?? 0,
      requested,
      titles: {
        passed: run.result?.passingResults.map((p) => p.title) ?? [],
        failed: run.result?.findings.map((f) => f.title) ?? [],
      },
      error: run.error,
    };
  } finally {
    restore();
  }
}

/**
 * Run every fixture for a definition and report what is not proven.
 *
 * A check that only ever passes is the dangerous one: it looks healthy and would
 * report compliance for a broken tenant. Each fixture must therefore produce at
 * least one pass and at least one failure.
 */
export async function runFixtures(
  definition: DynamicIntegrationDefinition,
  fixtures: CheckFixture[],
): Promise<FixtureReport> {
  const outcomes: CheckOutcome[] = [];
  const problems: string[] = [];

  for (const fixture of fixtures) {
    const outcome = await runCheckAgainstFixture(definition, fixture);
    outcomes.push(outcome);

    if (outcome.error) {
      problems.push(`${outcome.checkSlug}: run errored — ${outcome.error}`);
      continue;
    }
    if (outcome.requested.length === 0) {
      problems.push(`${outcome.checkSlug}: called no API path at all`);
    }
    if (outcome.passed === 0) {
      problems.push(`${outcome.checkSlug}: never passed, so a healthy tenant would fail`);
    }
    if (outcome.failed === 0) {
      problems.push(
        `${outcome.checkSlug}: never failed, so a broken tenant would look compliant`,
      );
    }
  }

  const covered = new Set(fixtures.map((f) => f.checkSlug));
  const missingFixtures = definition.checks
    .map((c) => c.checkSlug)
    .filter((slug) => !covered.has(slug));

  for (const slug of missingFixtures) {
    problems.push(`${slug}: no fixture, so this check has never been executed`);
  }

  return { slug: definition.slug, outcomes, missingFixtures, problems };
}
