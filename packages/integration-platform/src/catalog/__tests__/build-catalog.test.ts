import { describe, expect, it } from 'bun:test';
import { buildCatalog, renderCatalogReadme } from '../build-catalog';
import type { DynamicIntegrationDefinition } from '../../dsl/types';
import type { IntegrationManifest } from '../../types';

function manifest(overrides: Partial<IntegrationManifest> = {}): IntegrationManifest {
  return {
    id: 'github',
    name: 'GitHub',
    description: 'Proves that repositories are protected',
    category: 'Development',
    logoUrl: 'https://example.test/logo.png',
    docsUrl: 'https://docs.github.com',
    isActive: true,
    auth: { type: 'oauth2', config: {} },
    capabilities: ['checks'],
    checks: [
      {
        id: 'branch_protection',
        name: 'Branch protection',
        description: 'Main requires review',
        defaultSeverity: 'high',
        run: async () => {},
      },
    ],
    ...overrides,
  } as IntegrationManifest;
}

function definition(
  overrides: Partial<DynamicIntegrationDefinition & { isActive?: boolean }> = {},
): DynamicIntegrationDefinition & { isActive?: boolean } {
  return {
    slug: 'cloudflare',
    name: 'Cloudflare',
    description: 'Proves that zones enforce HTTPS',
    category: 'Infrastructure',
    logoUrl: 'https://example.test/logo.png',
    docsUrl: 'https://developers.cloudflare.com/api/',
    authConfig: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    isActive: false,
    checks: [
      {
        checkSlug: 'always_use_https',
        name: 'Zones redirect HTTP to HTTPS',
        description: 'Every zone forces HTTPS',
        defaultSeverity: 'high',
        definition: { steps: [{ type: 'fetch', path: '/zones', as: 'zones' }] },
      },
    ],
    ...overrides,
  } as unknown as DynamicIntegrationDefinition & { isActive?: boolean };
}

describe('buildCatalog', () => {
  it('never publishes the check logic', () => {
    const catalog = buildCatalog([manifest()], [definition()]);
    const serialised = JSON.stringify(catalog);

    expect(serialised).not.toContain('steps');
    expect(serialised).not.toContain('/zones');
    expect(serialised).not.toContain('forEach');
    // The customer-facing description of each check does survive.
    expect(serialised).toContain('Every zone forces HTTPS');
  });

  it('counts an authored definition as unverified, not as live', () => {
    const catalog = buildCatalog([manifest()], [definition()]);

    expect(catalog.index.liveCount).toBe(1);
    expect(catalog.index.unverifiedCount).toBe(1);
    expect(catalog.entries.find((e) => e.slug === 'cloudflare')?.status).toBe('unverified');
  });

  it('counts a dynamic integration as live once someone activated it', () => {
    const catalog = buildCatalog([], [definition({ isActive: true })]);

    expect(catalog.index.liveCount).toBe(1);
    expect(catalog.index.unverifiedCount).toBe(0);
  });

  it('leaves unverified integrations out of the category counts', () => {
    const catalog = buildCatalog([manifest()], [definition()]);

    expect(catalog.index.byCategory).toEqual({ Development: 1 });
    expect(catalog.index.byCategory.Infrastructure).toBeUndefined();
  });

  it('marks a deliberately hidden code manifest as hidden, not live', () => {
    const catalog = buildCatalog([manifest({ isActive: false })]);

    expect(catalog.index.liveCount).toBe(0);
    expect(catalog.entries[0]?.status).toBe('hidden');
  });

  it('skips the template manifest', () => {
    const catalog = buildCatalog([manifest({ id: '_template' }), manifest()]);

    expect(catalog.entries.map((e) => e.slug)).toEqual(['github']);
  });

  it('lets the reviewed code manifest win a slug clash', () => {
    const catalog = buildCatalog(
      [manifest({ id: 'cloudflare', name: 'Cloudflare (code)' })],
      [definition({ name: 'Cloudflare (authored)' })],
    );

    const entry = catalog.entries.find((e) => e.slug === 'cloudflare');
    expect(entry?.name).toBe('Cloudflare (code)');
    expect(entry?.source).toBe('code');
    expect(catalog.entries.length).toBe(1);
  });

  it('sorts by slug so the published file has a stable diff', () => {
    const catalog = buildCatalog([
      manifest({ id: 'zulip', name: 'Zulip' }),
      manifest({ id: 'asana', name: 'Asana' }),
      manifest(),
    ]);

    expect(catalog.entries.map((e) => e.slug)).toEqual(['asana', 'github', 'zulip']);
  });

  it('records each check with its severity', () => {
    const catalog = buildCatalog([manifest()]);

    expect(catalog.entries[0]?.checks).toEqual([
      {
        slug: 'branch_protection',
        name: 'Branch protection',
        description: 'Main requires review',
        defaultSeverity: 'high',
      },
    ]);
  });
});

describe('renderCatalogReadme', () => {
  it('states the live count and keeps unverified integrations in their own section', () => {
    const catalog = buildCatalog([manifest()], [definition()]);
    const readme = renderCatalogReadme(catalog, '2026-08-10');

    expect(readme).toContain('**1 live integrations.**');
    expect(readme).toContain('unverified');
    expect(readme).toContain('## Unverified');
    expect(readme).toContain('never run against a real tenant');
  });

  it('omits the unverified section entirely when everything is proven', () => {
    const catalog = buildCatalog([manifest()]);
    const readme = renderCatalogReadme(catalog, '2026-08-10');

    expect(readme).not.toContain('## Unverified');
  });

  it('says plainly that the check logic is not published', () => {
    const readme = renderCatalogReadme(buildCatalog([manifest()]), '2026-08-10');

    expect(readme).toContain('What is not');
    expect(readme).toContain('stay in the product');
  });
});
