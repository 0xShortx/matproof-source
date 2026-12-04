/**
 * Seed the authored integration definitions into a database.
 *
 * The reviewed source for the integrations we author ourselves lives in
 * packages/integration-platform/src/dynamic-definitions/*.json. This script
 * upserts them into DynamicIntegration and DynamicCheck, and mirrors the
 * IntegrationProvider row the connect flow reads.
 *
 * It writes straight to the database rather than through the admin API, because
 * the admin endpoints sit behind PlatformAdminGuard and a script cannot mint a
 * platform-admin session. In production, prefer the authoring UI, which goes
 * through the API and records version history.
 *
 * Every definition is seeded with isActive: false. Activating an integration is a
 * separate, deliberate act performed after its checks run against a real tenant.
 *
 * Usage:
 *   DATABASE_URL="postgresql://..." bun run scripts/seed-dynamic-integrations.ts
 *   DATABASE_URL="postgresql://..." bun run scripts/seed-dynamic-integrations.ts --only cloudflare
 */
import { db } from '@matproof/db';
import { validateIntegrationDefinition } from '@matproof/integration-platform';
import { AUTHORED_DEFINITIONS } from '../packages/integration-platform/src/dynamic-definitions';

type Definition = (typeof AUTHORED_DEFINITIONS)[number];

/** Host and database name only — enough to confirm the target, never the credential. */
function describeDatabase(url: string | undefined): string {
  if (!url) return '<DATABASE_URL not set>';
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return '<unparseable DATABASE_URL>';
  }
}

function parseOnly(): string | null {
  const index = process.argv.indexOf('--only');
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

async function seed(definition: Definition) {
  // Validate before writing. A row that fails the schema is skipped by the
  // manifest loader at runtime, which looks like the integration vanished.
  const validation = validateIntegrationDefinition(definition);
  if (!validation.success) {
    throw new Error(`${definition.slug} is not valid:\n  ${validation.errors?.join('\n  ')}`);
  }

  const { checks, ...integration } = definition;

  const row = await db.dynamicIntegration.upsert({
    where: { slug: integration.slug },
    create: {
      slug: integration.slug,
      name: integration.name,
      description: integration.description,
      category: integration.category,
      logoUrl: integration.logoUrl,
      docsUrl: integration.docsUrl ?? null,
      baseUrl: integration.baseUrl ?? null,
      authConfig: integration.authConfig,
      capabilities: integration.capabilities,
      isActive: false,
    },
    update: {
      name: integration.name,
      description: integration.description,
      category: integration.category,
      logoUrl: integration.logoUrl,
      docsUrl: integration.docsUrl ?? null,
      baseUrl: integration.baseUrl ?? null,
      authConfig: integration.authConfig,
      capabilities: integration.capabilities,
      // isActive is deliberately not touched: re-seeding must never silently
      // deactivate an integration that someone activated after verifying it.
    },
  });

  for (const [index, check] of checks.entries()) {
    await db.dynamicCheck.upsert({
      where: {
        integrationId_checkSlug: { integrationId: row.id, checkSlug: check.checkSlug },
      },
      create: {
        integrationId: row.id,
        checkSlug: check.checkSlug,
        name: check.name,
        description: check.description,
        taskMapping: (check as { taskMapping?: string }).taskMapping ?? null,
        defaultSeverity: check.defaultSeverity,
        definition: check.definition,
        variables: (check as { variables?: unknown }).variables ?? [],
        sortOrder: index,
      },
      update: {
        name: check.name,
        description: check.description,
        taskMapping: (check as { taskMapping?: string }).taskMapping ?? null,
        defaultSeverity: check.defaultSeverity,
        definition: check.definition,
        variables: (check as { variables?: unknown }).variables ?? [],
        sortOrder: index,
      },
    });
  }

  // The connect flow reads IntegrationProvider, so keep it in step.
  await db.integrationProvider.upsert({
    where: { slug: integration.slug },
    create: {
      slug: integration.slug,
      name: integration.name,
      category: integration.category,
      capabilities: integration.capabilities,
      isActive: false,
    },
    update: {
      name: integration.name,
      category: integration.category,
      capabilities: integration.capabilities,
    },
  });

  return { slug: integration.slug, checks: checks.length, active: row.isActive };
}

async function main() {
  const only = parseOnly();
  const targets = only
    ? AUTHORED_DEFINITIONS.filter((d) => d.slug === only)
    : AUTHORED_DEFINITIONS;

  if (targets.length === 0) {
    throw new Error(`No definition with slug "${only}"`);
  }

  // Never print the connection string: this script is run against production and
  // its output ends up in terminals, CI logs and transcripts.
  console.log(`database: ${describeDatabase(process.env.DATABASE_URL)}`);
  console.log(`seeding ${targets.length} definition(s)\n`);

  for (const definition of targets) {
    const result = await seed(definition);
    console.log(
      `  ${result.slug.padEnd(14)} ${String(result.checks).padStart(2)} checks  ` +
        `${result.active ? 'ACTIVE' : 'inactive'}`,
    );
  }

  console.log('\nDone. Activate an integration only after its checks run against a real tenant.');
}

main()
  .catch((error) => {
    console.error('\nseed failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect?.();
  });
