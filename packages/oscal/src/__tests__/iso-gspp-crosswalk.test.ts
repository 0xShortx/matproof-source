/**
 * The mapping parser against BSI's real published crosswalk, not fixtures.
 *
 * Every number here was measured off the vendored snapshots and is asserted
 * rather than described, for the same reason as `grundschutz-catalog.test.ts`:
 * these numbers are the coverage story a customer sees. A BSI refresh that
 * moves one should fail here, in a diff someone reads, rather than quietly
 * changing what the product claims.
 *
 * The relationship tally is the load-bearing part. 262 of the 299 mapped
 * Grundschutz++ controls are `subset-of` — ISO evidence is relevant but does
 * not close them — so any single-percentage rendering of this crosswalk
 * overstates a customer's position by roughly ten to one.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCatalogJson } from '../parse-catalog.js';
import { flattenMaps, parseMappingJson } from '../parse-mapping.js';
import { flattenControls } from '../walk.js';

const VENDOR_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../db/prisma/seed/oscal/vendor',
);

const read = (file: string) => readFileSync(join(VENDOR_DIR, file), 'utf8');

const mapping = parseMappingJson(
  read('ISO27001-AnnexA-to-GS++-mapping.json'),
  'ISO27001-AnnexA-to-GS++-mapping.json',
);
const flat = flattenMaps(mapping);

const catalogControlIds = new Set(
  ['Grundschutz++-catalog.json', 'Lieferkettensicherheit-catalog.json'].flatMap((file) =>
    flattenControls(parseCatalogJson(read(file), file)).map((entry) => entry.control.id),
  ),
);

/** Strongest relationship wins, matching `transform-crosswalk.ts`. */
const RANK: Record<string, number> = { 'intersects-with': 0, 'subset-of': 1, 'equivalent-to': 2 };

describe('BSI ISO 27001 Annex A → Grundschutz++ crosswalk', () => {
  it('parses at the version BSI publishes', () => {
    expect(mapping.metadata['oscal-version']).toBe('1.2.2');
    expect(mapping.metadata.version).toBe('1.0.1-qa');
    expect(mapping.metadata['last-modified']).toBe('2026-05-27T00:00:00+02:00');
  });

  it('splits into a Methodik block and a Stand-der-Technik-Kernel block', () => {
    expect(mapping.mappings).toHaveLength(2);
    expect(mapping.mappings.map((m) => m['target-resource']?.href)).toEqual([
      'BSI-Methodik-Grundschutz++-catalog.json',
      'BSI-Stand-der-Technik-Kernel-catalog.json',
    ]);
    expect(mapping.mappings.map((m) => m.maps.length)).toEqual([13, 83]);
  });

  it('covers all 93 ISO 27001:2022 Annex A controls', () => {
    expect(new Set(flat.map((f) => f.sourceId)).size).toBe(93);
  });

  it('names 299 distinct Grundschutz++ controls', () => {
    expect(new Set(flat.map((f) => f.targetId)).size).toBe(299);
  });

  it('uses only relationships the transform knows how to inherit', () => {
    expect(new Set(flat.map((f) => f.relationship))).toEqual(
      new Set(['subset-of', 'equivalent-to', 'intersects-with']),
    );
  });

  /**
   * The number that must not be flattened. If a refresh moves `equivalent-to`
   * materially, the product's "satisfied" count moves with it.
   */
  it('is overwhelmingly subset-of, not equivalence', () => {
    const strongest = new Map<string, string>();
    for (const f of flat) {
      const current = strongest.get(f.targetId);
      if (!current || RANK[f.relationship]! > RANK[current]!) {
        strongest.set(f.targetId, f.relationship);
      }
    }
    const tally = { 'equivalent-to': 0, 'subset-of': 0, 'intersects-with': 0 };
    for (const relationship of strongest.values()) {
      tally[relationship as keyof typeof tally] += 1;
    }
    expect(tally).toEqual({ 'equivalent-to': 27, 'subset-of': 262, 'intersects-with': 10 });
  });

  /**
   * BSI renumbered the methodology controls on 2026-06-30, after publishing
   * this crosswalk on 05-27, and has not reissued it. The transform carries a
   * dated allowlist of exactly these ids; a 23rd breaks the build.
   */
  it('references 22 Grundschutz++ controls that no longer exist, all in five Themen', () => {
    const dangling = [...new Set(flat.map((f) => f.targetId))].filter(
      (id) => !catalogControlIds.has(id),
    );
    expect(dangling).toHaveLength(22);
    expect(new Set(dangling.map((id) => id.split('.')[0]))).toEqual(
      new Set(['GC', 'PERF', 'BER', 'DET', 'GEB']),
    );
    expect(dangling.filter((id) => id.startsWith('GC.') || id.startsWith('PERF.'))).toHaveLength(15);
  });

  it('resolves 277 targets against the vendored catalogs', () => {
    const resolvable = [...new Set(flat.map((f) => f.targetId))].filter((id) =>
      catalogControlIds.has(id),
    );
    expect(resolvable).toHaveLength(277);
  });

  it('maps ISO controls into both the supply-chain kernel and the methodology', () => {
    const byBlock = flat.filter((f) => f.targetCatalog === 'BSI-Methodik-Grundschutz++-catalog.json');
    expect(byBlock.length).toBeGreaterThan(0);
    expect(byBlock.every((f) => f.sourceCatalog === 'ISO27001-AnnexA-catalog.json')).toBe(true);
  });
});
