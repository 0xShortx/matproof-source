/**
 * End-to-end check of the dynamic integration platform.
 *
 * Proves the whole chain in one run: a DynamicIntegration row in Postgres becomes
 * a registry manifest, its DSL definition becomes a runnable check, and the check
 * produces real pass and fail results against a stubbed HTTP API.
 *
 * Unit tests mock one layer each. This script mocks nothing but the vendor API.
 *
 * Usage (scratch database only — never point this at prod):
 *   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/matproof_dsl" \
 *     bun run scripts/verify-dynamic-integration.ts
 */
import { db } from '@matproof/db';
import { getManifest, registry, runAllChecks } from '@matproof/integration-platform';
import { convertDynamicIntegrations } from '../apps/api/src/integration-platform/services/dynamic-manifest-builder';
import type { DynamicIntegrationWithChecks } from '../apps/api/src/integration-platform/repositories/dynamic-integration.repository';

const SLUG = 'verify-scratch-vendor';

/** Two buckets: one encrypted (passes), one not (fails). */
const FAKE_API_RESPONSE = {
  buckets: [
    { id: 'b-1', name: 'audit-logs', encryption: 'aes256' },
    { id: 'b-2', name: 'public-dump', encryption: 'none' },
  ],
};

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    console.error(`FAIL  ${message}`);
    process.exitCode = 1;
    throw new Error(message);
  }
  console.log(`ok    ${message}`);
}

async function seed() {
  await db.dynamicIntegration.deleteMany({ where: { slug: SLUG } });

  return db.dynamicIntegration.create({
    data: {
      slug: SLUG,
      name: 'Scratch Vendor',
      description: 'Seeded by verify-dynamic-integration.ts',
      category: 'Cloud',
      logoUrl: 'https://example.test/logo.png',
      baseUrl: 'https://api.example.test',
      authConfig: {
        type: 'api_key',
        config: { in: 'header', name: 'Authorization', prefix: 'Bearer ' },
      },
      capabilities: ['checks'],
      isActive: true,
      checks: {
        create: [
          {
            checkSlug: 'bucket_encryption',
            name: 'Bucket encryption enabled',
            description: 'Every bucket must use server-side encryption',
            defaultSeverity: 'high',
            definition: {
              steps: [
                { type: 'fetch', path: '/buckets', as: 'buckets', dataPath: 'buckets' },
                {
                  type: 'forEach',
                  collection: 'buckets',
                  itemAs: 'bucket',
                  resourceType: 'bucket',
                  resourceIdPath: 'bucket.id',
                  conditions: [
                    { field: 'bucket.encryption', operator: 'neq', value: 'none' },
                  ],
                  onPass: {
                    title: 'Bucket {{bucket.name}} is encrypted',
                    resourceType: 'bucket',
                    resourceId: '{{bucket.id}}',
                  },
                  onFail: {
                    title: 'Bucket {{bucket.name}} is not encrypted',
                    resourceType: 'bucket',
                    resourceId: '{{bucket.id}}',
                    severity: 'high',
                    remediation: 'Enable server-side encryption on the bucket.',
                  },
                },
              ],
            },
          },
        ],
      },
    },
    include: { checks: true },
  });
}

async function main() {
  console.log(`database: ${process.env.DATABASE_URL}\n`);
  assert(
    !/prod|neon\.tech|amazonaws/.test(process.env.DATABASE_URL ?? ''),
    'DATABASE_URL points at a scratch database',
  );

  const created = await seed();
  assert(created.checks.length === 1, 'seeded one integration with one check');

  // 1. Rows become manifests.
  const rows = (await db.dynamicIntegration.findMany({
    where: { isActive: true, slug: SLUG },
    include: { checks: { where: { isEnabled: true } } },
  })) as DynamicIntegrationWithChecks[];

  const manifests = convertDynamicIntegrations(rows, (slug, error) => {
    console.error(`conversion failed for ${slug}`, error);
  });
  assert(manifests.length === 1, 'row converted into a manifest');

  // 2. Manifests reach the registry.
  registry.refreshDynamic(manifests);
  const manifest = getManifest(SLUG);
  assert(manifest !== undefined, 'manifest is in the registry');
  assert(manifest!.checks?.length === 1, 'manifest carries its check');
  assert(registry.isCodeManifest(SLUG) === false, 'registry marks it as dynamic');

  // 3. The DSL executes against a stubbed vendor API.
  const originalFetch = globalThis.fetch;
  let requestedUrl = '';
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    requestedUrl = String(input);
    return new Response(JSON.stringify(FAKE_API_RESPONSE), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  try {
    const run = await runAllChecks({
      manifest: manifest!,
      credentials: { apiKey: 'scratch-token' },
      connectionId: 'conn_scratch',
      organizationId: 'org_scratch',
    });

    assert(requestedUrl.includes('/buckets'), `DSL called the vendor path (${requestedUrl})`);
    assert(run.results.length === 1, 'one check ran');
    assert(run.totalPassing === 1, `one bucket passed (got ${run.totalPassing})`);
    assert(run.totalFindings === 1, `one bucket failed (got ${run.totalFindings})`);

    const run0 = run.results[0]!;
    assert(run0.status === 'failed', 'check reports failed because a finding exists');

    const result = run0.result!;
    assert(result.summary.totalChecked === 2, 'both buckets were evaluated');

    const finding = result.findings[0];
    assert(finding?.resourceId === 'b-2', 'the finding names the unencrypted bucket');
    assert(
      finding?.title === 'Bucket public-dump is not encrypted',
      `template interpolation worked (got "${finding?.title}")`,
    );
    assert(finding?.severity === 'high', 'severity came from the DSL');
    assert(
      finding?.remediation === 'Enable server-side encryption on the bucket.',
      'remediation came from the DSL',
    );

    const passing = result.passingResults[0];
    assert(passing?.resourceId === 'b-1', 'the passing result names the encrypted bucket');
    assert(
      passing?.evidence !== undefined,
      'the passing result carries evidence for the auditor',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }

  // 4. Cleanup. The cascade removes the checks.
  await db.dynamicIntegration.deleteMany({ where: { slug: SLUG } });
  registry.refreshDynamic([]);
  assert(getManifest(SLUG) === undefined, 'cleanup removed the manifest');

  console.log('\nAll checks passed.');
}

main()
  .catch((error) => {
    console.error('\nverification failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect?.();
  });
