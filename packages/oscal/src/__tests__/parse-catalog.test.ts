import { describe, expect, it } from 'vitest';
import {
  isSupportedOscalVersion,
  OscalParseError,
  OscalVersionError,
  parseCatalog,
  parseCatalogJson,
} from '../parse-catalog.js';

function catalogWith(overrides: Record<string, unknown> = {}) {
  const { metadata: metadataOverrides, ...bodyOverrides } = overrides;
  return {
    catalog: {
      uuid: '00000000-0000-4000-8000-000000000000',
      ...bodyOverrides,
      metadata: {
        title: 'Test catalog',
        'last-modified': '2026-07-16T05:12:00.000Z',
        version: '2026-07-16',
        'oscal-version': '1.1.3',
        ...(metadataOverrides as Record<string, unknown> | undefined),
      },
    },
  };
}

describe('isSupportedOscalVersion', () => {
  it.each(['1.1.0', '1.1.3', '1.2.0', '1.2.2', '1.2.99'])('accepts %s', (version) => {
    expect(isSupportedOscalVersion(version)).toBe(true);
  });

  it.each(['1.0.0', '1.0.4', '1.3.0', '2.0.0', '', 'draft', 'v1.1.3'])(
    'rejects %s',
    (version) => {
      expect(isSupportedOscalVersion(version)).toBe(false);
    },
  );

  it('tolerates surrounding whitespace', () => {
    expect(isSupportedOscalVersion(' 1.1.3 ')).toBe(true);
  });
});

describe('parseCatalog', () => {
  it('returns the catalog body for a minimal valid document', () => {
    const catalog = parseCatalog(catalogWith());
    expect(catalog.metadata.title).toBe('Test catalog');
    expect(catalog.metadata['oscal-version']).toBe('1.1.3');
  });

  it('accepts a 1.2.x document — the BSI mapping-collection line', () => {
    expect(() =>
      parseCatalog(catalogWith({ metadata: { 'oscal-version': '1.2.2' } })),
    ).not.toThrow();
  });

  it('names the version it found when rejecting an unsupported one', () => {
    try {
      parseCatalog(catalogWith({ metadata: { 'oscal-version': '1.0.4' } }), 'bad.json');
      expect.unreachable('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(OscalVersionError);
      expect((error as OscalVersionError).foundVersion).toBe('1.0.4');
      // The number has to be in the message: "unsupported version" alone is
      // useless when a publisher bumps the spec under us.
      expect((error as Error).message).toContain('1.0.4');
      expect((error as Error).message).toContain('bad.json');
    }
  });

  it('rejects a profile document — wrong root key', () => {
    expect(() => parseCatalog({ profile: { uuid: 'x' } }, 'profile.json')).toThrow(OscalParseError);
  });

  it('rejects a catalog missing metadata', () => {
    expect(() => parseCatalog({ catalog: { uuid: 'x' } })).toThrow(OscalParseError);
  });

  it('preserves unknown fields rather than dropping them', () => {
    const catalog = parseCatalog(catalogWith({ 'back-matter': { resources: [] } }));
    expect(catalog['back-matter']).toEqual({ resources: [] });
  });
});

describe('parseCatalogJson', () => {
  it('parses a JSON string', () => {
    expect(parseCatalogJson(JSON.stringify(catalogWith())).metadata.version).toBe('2026-07-16');
  });

  it('reports invalid JSON as a parse error naming the source', () => {
    expect(() => parseCatalogJson('{not json', 'broken.json')).toThrow(OscalParseError);
    expect(() => parseCatalogJson('{not json', 'broken.json')).toThrow(/broken\.json/);
  });
});
