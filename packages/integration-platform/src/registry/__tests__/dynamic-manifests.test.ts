import { afterEach, describe, expect, it } from 'bun:test';
import { getAllManifests, getManifest, isCodeManifest, registry } from '../index';
import type { IntegrationManifest } from '../../types';

/**
 * The registry holds two kinds of manifest: code manifests bundled in this package,
 * and dynamic manifests loaded from the DynamicIntegration table at runtime.
 *
 * The rule these tests protect: a code manifest always wins. A database row can
 * never override, shadow, or delete a bundled integration.
 */

const CODE_MANIFEST_ID = 'github';

function makeDynamic(id: string, overrides: Partial<IntegrationManifest> = {}): IntegrationManifest {
  return {
    id,
    name: `Dynamic ${id}`,
    description: 'Loaded from the database',
    category: 'Security',
    logoUrl: 'https://example.test/logo.png',
    isActive: true,
    auth: { type: 'api_key', config: { in: 'header', name: 'Authorization' } },
    capabilities: ['checks'],
    checks: [],
    ...overrides,
  } as IntegrationManifest;
}

afterEach(() => {
  // Drop every dynamic manifest. Code manifests survive this by design.
  registry.refreshDynamic([]);
});

describe('registry dynamic manifests', () => {
  it('registers a dynamic manifest that has no code counterpart', () => {
    registry.registerDynamic(makeDynamic('acme-scanner'));

    expect(getManifest('acme-scanner')?.name).toBe('Dynamic acme-scanner');
    expect(isCodeManifest('acme-scanner')).toBe(false);
  });

  it('refuses to override a code manifest', () => {
    const before = getManifest(CODE_MANIFEST_ID);
    expect(before).toBeDefined();
    expect(isCodeManifest(CODE_MANIFEST_ID)).toBe(true);

    registry.registerDynamic(makeDynamic(CODE_MANIFEST_ID, { name: 'Hijacked' }));

    expect(getManifest(CODE_MANIFEST_ID)?.name).toBe(before!.name);
    expect(getManifest(CODE_MANIFEST_ID)?.name).not.toBe('Hijacked');
  });

  it('refuses to unregister a code manifest', () => {
    registry.unregisterDynamic(CODE_MANIFEST_ID);

    expect(getManifest(CODE_MANIFEST_ID)).toBeDefined();
  });

  it('unregisters a dynamic manifest', () => {
    registry.registerDynamic(makeDynamic('acme-scanner'));
    registry.unregisterDynamic('acme-scanner');

    expect(getManifest('acme-scanner')).toBeUndefined();
  });

  it('replaces every dynamic manifest and keeps the code ones', () => {
    const codeCount = getAllManifests().filter((m) => isCodeManifest(m.id)).length;

    registry.registerDynamic(makeDynamic('first'));
    registry.refreshDynamic([makeDynamic('second'), makeDynamic('third')]);

    expect(getManifest('first')).toBeUndefined();
    expect(getManifest('second')).toBeDefined();
    expect(getManifest('third')).toBeDefined();
    expect(getAllManifests().filter((m) => isCodeManifest(m.id)).length).toBe(codeCount);
    expect(getManifest(CODE_MANIFEST_ID)).toBeDefined();
  });

  it('skips an invalid row instead of dropping the valid ones', () => {
    const noCapabilities = makeDynamic('broken', { capabilities: [] });

    registry.refreshDynamic([makeDynamic('good'), noCapabilities]);

    expect(getManifest('good')).toBeDefined();
    expect(getManifest('broken')).toBeUndefined();
  });

  it('ignores a code-manifest id inside a refresh payload', () => {
    const before = getManifest(CODE_MANIFEST_ID)!.name;

    registry.refreshDynamic([makeDynamic(CODE_MANIFEST_ID, { name: 'Hijacked' })]);

    expect(getManifest(CODE_MANIFEST_ID)?.name).toBe(before);
  });
});
