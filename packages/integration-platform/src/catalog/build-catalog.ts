import type { DynamicIntegrationDefinition } from '../dsl/types';
import type { IntegrationManifest } from '../types';

/**
 * Builds the public integrations catalog.
 *
 * Two rules shape what comes out.
 *
 * The catalog carries metadata only: vendor, category, auth type, and the name,
 * description and severity of each check. It never carries the DSL or the
 * endpoints a check calls. That is the implementation, and publishing it hands a
 * competitor our coverage logic for free.
 *
 * The catalog states what is proven. An integration whose checks have never run
 * against a real tenant is listed as unverified, not counted as live, and left
 * out of any total we put in front of a customer. Claiming coverage we have not
 * measured is the one thing a compliance vendor cannot do.
 */

export type CatalogStatus = 'live' | 'unverified' | 'hidden';

export interface CatalogCheck {
  slug: string;
  name: string;
  description: string;
  defaultSeverity: string;
}

export interface CatalogEntry {
  slug: string;
  name: string;
  description: string;
  category: string;
  authType: string;
  docsUrl?: string;
  capabilities: string[];
  /** 'code' means reviewed in a pull request; 'dynamic' means authored as data. */
  source: 'code' | 'dynamic';
  status: CatalogStatus;
  checkCount: number;
  checks: CatalogCheck[];
}

export interface CatalogIndex {
  /** Integrations a customer can connect today. */
  liveCount: number;
  /** Authored but never run against a real tenant. */
  unverifiedCount: number;
  byCategory: Record<string, number>;
  integrations: Array<Omit<CatalogEntry, 'checks'>>;
}

export interface Catalog {
  index: CatalogIndex;
  entries: CatalogEntry[];
}

function checksOfManifest(manifest: IntegrationManifest): CatalogCheck[] {
  return (manifest.checks ?? []).map((check) => ({
    slug: check.id,
    name: check.name,
    description: check.description,
    defaultSeverity: check.defaultSeverity ?? 'medium',
  }));
}

function checksOfDefinition(definition: DynamicIntegrationDefinition): CatalogCheck[] {
  return definition.checks.map((check) => ({
    slug: check.checkSlug,
    name: check.name,
    description: check.description,
    defaultSeverity: check.defaultSeverity ?? 'medium',
  }));
}

function entryFromManifest(manifest: IntegrationManifest): CatalogEntry {
  return {
    slug: manifest.id,
    name: manifest.name,
    description: manifest.description,
    category: manifest.category,
    authType: manifest.auth.type,
    docsUrl: manifest.docsUrl,
    capabilities: [...(manifest.capabilities ?? [])],
    source: 'code',
    // A code manifest ships in a release, so it is live unless deliberately hidden.
    status: manifest.isActive === false ? 'hidden' : 'live',
    checkCount: manifest.checks?.length ?? 0,
    checks: checksOfManifest(manifest),
  };
}

function entryFromDefinition(
  definition: DynamicIntegrationDefinition & { isActive?: boolean },
): CatalogEntry {
  return {
    slug: definition.slug,
    name: definition.name,
    description: definition.description,
    category: definition.category,
    authType: definition.authConfig.type,
    docsUrl: definition.docsUrl,
    capabilities: [...(definition.capabilities ?? ['checks'])],
    source: 'dynamic',
    // Authored definitions ship inactive. Active only ever means a human ran the
    // checks against a real tenant and turned it on.
    status: definition.isActive ? 'live' : 'unverified',
    checkCount: definition.checks.length,
    checks: checksOfDefinition(definition),
  };
}

/**
 * Build the catalog from the code manifests and the authored definitions.
 *
 * A code manifest wins a slug clash, matching the registry: the reviewed
 * implementation is the one that runs, so it is the one we describe.
 */
export function buildCatalog(
  manifests: IntegrationManifest[],
  definitions: Array<DynamicIntegrationDefinition & { isActive?: boolean }> = [],
): Catalog {
  const bySlug = new Map<string, CatalogEntry>();

  for (const manifest of manifests) {
    if (manifest.id === '_template') continue;
    bySlug.set(manifest.id, entryFromManifest(manifest));
  }

  for (const definition of definitions) {
    if (bySlug.has(definition.slug)) continue;
    bySlug.set(definition.slug, entryFromDefinition(definition));
  }

  const entries = [...bySlug.values()].sort((a, b) => a.slug.localeCompare(b.slug));

  const byCategory: Record<string, number> = {};
  for (const entry of entries) {
    if (entry.status !== 'live') continue;
    byCategory[entry.category] = (byCategory[entry.category] ?? 0) + 1;
  }

  return {
    index: {
      liveCount: entries.filter((e) => e.status === 'live').length,
      unverifiedCount: entries.filter((e) => e.status === 'unverified').length,
      byCategory,
      integrations: entries.map(({ checks: _checks, ...rest }) => rest),
    },
    entries,
  };
}

/** Render the catalog README, so the published list explains its own numbers. */
export function renderCatalogReadme(catalog: Catalog, generatedAt: string): string {
  const { index, entries } = catalog;
  const categories = Object.keys(index.byCategory).sort();

  const live = entries.filter((e) => e.status === 'live');
  const unverified = entries.filter((e) => e.status === 'unverified');

  const rows = (list: CatalogEntry[]) =>
    list
      .map(
        (e) =>
          `| [${e.name}](integrations/${e.slug}.json) | \`${e.slug}\` | ${e.category} | ${e.authType} | ${e.checkCount} |`,
      )
      .join('\n');

  return `# Matproof integrations catalog

Every integration Matproof can run, and every check each one performs.

**${index.liveCount} live integrations.** Live means the integration ships in a
release and its checks run against customer tenants.

${
  unverified.length > 0
    ? `${index.unverifiedCount} further integrations are authored but **unverified**: their
checks have never run against a real tenant, so they are listed separately and
are not part of the count above.`
    : ''
}

> Last updated: ${generatedAt}

## What is in here

Per integration: vendor, category, authentication type, capabilities, and the
name, description and default severity of every check.

## What is not

The check logic. Endpoints, request bodies, response parsing and pass or fail
conditions stay in the product.

## Live integrations by category

${categories.map((c) => `- **${c}** — ${index.byCategory[c]}`).join('\n')}

## Live

| Integration | Slug | Category | Auth | Checks |
|---|---|---|---|---|
${rows(live)}

${
  unverified.length > 0
    ? `## Unverified

Authored, schema-valid, and executed against recorded fixtures. Not yet run
against a real tenant, so we make no claim about them.

| Integration | Slug | Category | Auth | Checks |
|---|---|---|---|---|
${rows(unverified)}`
    : ''
}
`;
}
