import { describe, expect, it } from 'vitest';
import { OscalParseError, OscalVersionError } from '../parse-catalog.js';
import { flattenMaps, parseMapping, parseMappingJson } from '../parse-mapping.js';

function mappingWith(overrides: Record<string, unknown> = {}) {
  const { metadata: metadataOverrides, mappings, ...bodyOverrides } = overrides;
  return {
    'mapping-collection': {
      uuid: '00000000-0000-4000-8000-000000000000',
      ...bodyOverrides,
      metadata: {
        title: 'Test mapping',
        'last-modified': '2026-05-27T00:00:00+02:00',
        version: '1.0.1-qa',
        'oscal-version': '1.2.2',
        ...(metadataOverrides as Record<string, unknown> | undefined),
      },
      mappings: mappings ?? [
        {
          'source-resource': { type: 'catalog', href: 'ISO.json' },
          'target-resource': { type: 'catalog', href: 'GSPP.json' },
          maps: [
            {
              relationship: 'subset-of',
              sources: [{ type: 'control', 'id-ref': '5.1' }],
              targets: [{ type: 'control', 'id-ref': 'ORP.1.1' }],
            },
          ],
        },
      ],
    },
  };
}

describe('parseMapping', () => {
  it('accepts a minimal mapping-collection', () => {
    const collection = parseMapping(mappingWith());
    expect(collection.mappings).toHaveLength(1);
    expect(collection.mappings[0]!.maps[0]!.relationship).toBe('subset-of');
  });

  it('rejects a document with no mapping-collection', () => {
    expect(() => parseMapping({ catalog: {} }, 'x.json')).toThrow(OscalParseError);
  });

  it('names the source file and the failing path in the error', () => {
    expect(() => parseMapping(mappingWith({ mappings: [{}] }), 'broken.json')).toThrow(
      /broken\.json.*mappings/s,
    );
  });

  it('rejects an oscal-version outside the validated minor lines', () => {
    expect(() =>
      parseMapping(mappingWith({ metadata: { 'oscal-version': '1.0.4' } }), 'old.json'),
    ).toThrow(OscalVersionError);
  });

  /**
   * The whole reason this parser is lenient (D7). BSI's published crosswalk
   * declares 1.2.2 but carries `provenance`, which the NIST 1.2.2 schema does
   * not define. Rejecting on it would mean rejecting the only crosswalk that
   * exists, over a field we never read.
   */
  it('preserves publisher fields NIST does not define', () => {
    const collection = parseMapping(
      mappingWith({ provenance: { note: 'BSI internal QA' } }),
    ) as Record<string, unknown>;
    expect(collection.provenance).toEqual({ note: 'BSI internal QA' });
  });

  it('keeps unknown keys on a map entry', () => {
    const collection = parseMapping(
      mappingWith({
        mappings: [
          {
            maps: [
              {
                relationship: 'equivalent-to',
                sources: [{ type: 'control', 'id-ref': '5.1' }],
                targets: [{ type: 'control', 'id-ref': 'ORP.1.1' }],
                confidence: 'high',
              },
            ],
          },
        ],
      }),
    );
    expect(collection.mappings[0]!.maps[0]!).toMatchObject({ confidence: 'high' });
  });

  it('requires the fields the transform actually resolves', () => {
    expect(() =>
      parseMapping(
        mappingWith({
          mappings: [
            { maps: [{ relationship: 'subset-of', sources: [{ type: 'control' }], targets: [] }] },
          ],
        }),
      ),
    ).toThrow(OscalParseError);
  });

  it('reports at most five issues and counts the rest', () => {
    const maps = Array.from({ length: 9 }, () => ({ sources: [], targets: [] }));
    expect(() => parseMapping(mappingWith({ mappings: [{ maps }] }), 'many.json')).toThrow(
      /\(\+\d+ more\)/,
    );
  });
});

describe('parseMappingJson', () => {
  it('parses a JSON string', () => {
    expect(parseMappingJson(JSON.stringify(mappingWith())).mappings).toHaveLength(1);
  });

  it('reports invalid JSON as a parse error naming the source', () => {
    expect(() => parseMappingJson('{ not json', 'bad.json')).toThrow(OscalParseError);
    expect(() => parseMappingJson('{ not json', 'bad.json')).toThrow(/bad\.json/);
  });
});

describe('flattenMaps', () => {
  it('carries the mapping block resource hrefs onto every pair', () => {
    const [pair] = flattenMaps(parseMapping(mappingWith()));
    expect(pair).toMatchObject({
      relationship: 'subset-of',
      sourceId: '5.1',
      targetId: 'ORP.1.1',
      sourceCatalog: 'ISO.json',
      targetCatalog: 'GSPP.json',
    });
  });

  /**
   * The fidelity loss the transform has to account for: OSCAL lets one entry
   * make a single joint claim over several controls on each side, and a
   * pairwise table cannot express that. 2×3 becomes six rows.
   */
  it('fans an N×M entry out into N×M pairs', () => {
    const flat = flattenMaps(
      parseMapping(
        mappingWith({
          mappings: [
            {
              maps: [
                {
                  relationship: 'equivalent-to',
                  sources: [
                    { type: 'control', 'id-ref': '5.1' },
                    { type: 'control', 'id-ref': '5.2' },
                  ],
                  targets: [
                    { type: 'control', 'id-ref': 'A.1' },
                    { type: 'control', 'id-ref': 'A.2' },
                    { type: 'control', 'id-ref': 'A.3' },
                  ],
                },
              ],
            },
          ],
        }),
      ),
    );
    expect(flat).toHaveLength(6);
    expect(new Set(flat.map((f) => f.sourceId))).toEqual(new Set(['5.1', '5.2']));
    expect(flat.every((f) => f.entry.sources.length === 2)).toBe(true);
  });

  it('flattens across several mapping blocks', () => {
    const flat = flattenMaps(
      parseMapping(
        mappingWith({
          mappings: [
            {
              maps: [
                {
                  relationship: 'subset-of',
                  sources: [{ type: 'control', 'id-ref': '5.1' }],
                  targets: [{ type: 'control', 'id-ref': 'A.1' }],
                },
              ],
            },
            {
              maps: [
                {
                  relationship: 'subset-of',
                  sources: [{ type: 'control', 'id-ref': '5.2' }],
                  targets: [{ type: 'control', 'id-ref': 'B.1' }],
                },
              ],
            },
          ],
        }),
      ),
    );
    expect(flat).toHaveLength(2);
  });

  it('leaves resource hrefs undefined when the publisher set none', () => {
    const [pair] = flattenMaps(
      parseMapping(
        mappingWith({
          mappings: [
            {
              maps: [
                {
                  relationship: 'subset-of',
                  sources: [{ type: 'control', 'id-ref': '5.1' }],
                  targets: [{ type: 'control', 'id-ref': 'A.1' }],
                },
              ],
            },
          ],
        }),
      ),
    );
    expect(pair!.sourceCatalog).toBeUndefined();
    expect(pair!.targetCatalog).toBeUndefined();
  });
});
