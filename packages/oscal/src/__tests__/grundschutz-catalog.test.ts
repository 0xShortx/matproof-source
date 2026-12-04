/**
 * The parser against real BSI content, not fixtures.
 *
 * Every number here was measured off the vendored snapshot. They are asserted
 * rather than described so a BSI refresh that changes the catalog's shape fails
 * here — loudly, in a diff someone reads — instead of silently changing what a
 * customer sees. When a refresh legitimately moves a number, update it in the
 * same commit as the new snapshot.
 *
 * The vendor files live under `packages/db/prisma/seed/oscal/vendor` because
 * that is where the transform that consumes them lives. `packages/oscal` has no
 * dependency on `packages/db`; this is a test-only relative read, deliberately
 * not an import.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parseCatalogJson } from '../parse-catalog.js';
import type { OscalCatalogBody } from '../types.js';
import {
  cadenceParams,
  controlStatement,
  findPart,
  flattenControls,
  flattenGroups,
  leafGroups,
  propValue,
} from '../walk.js';

const VENDOR_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../db/prisma/seed/oscal/vendor',
);

function loadVendored(filename: string): OscalCatalogBody {
  return parseCatalogJson(readFileSync(join(VENDOR_DIR, filename), 'utf8'), filename);
}

const gspp = loadVendored('Grundschutz++-catalog.json');
const lks = loadVendored('Lieferkettensicherheit-catalog.json');

describe('Grundschutz++ catalog — metadata', () => {
  it('is the Anwenderkatalog at the vendored revision', () => {
    expect(gspp.metadata.title).toBe('Anwenderkatalog Grundschutz++');
    expect(gspp.metadata['oscal-version']).toBe('1.1.3');
    expect(gspp.metadata['last-modified']).toBe('2026-07-16T05:12:00.550662665Z');
  });
});

describe('Grundschutz++ catalog — shape', () => {
  const controls = flattenControls(gspp);
  const groups = flattenGroups(gspp);

  it('holds 999 controls, 651 top-level and 348 nested', () => {
    expect(controls).toHaveLength(999);
    expect(controls.filter((c) => c.depth === 0)).toHaveLength(651);
    expect(controls.filter((c) => c.depth > 0)).toHaveLength(348);
  });

  it('has 126 controls carrying sub-controls, nesting at most 3 deep', () => {
    expect(controls.filter((c) => (c.control.controls ?? []).length > 0)).toHaveLength(126);
    expect(Math.max(...controls.map((c) => c.depth))).toBe(3);
  });

  it('has 20 Themen and 139 Praktiken holding controls', () => {
    expect(groups.filter((g) => g.depth === 0)).toHaveLength(20);
    expect(leafGroups(gspp)).toHaveLength(139);
  });

  it('sits every single control at exactly group depth 2 — the premise of one control template per Praktik', () => {
    // D1(a) rests on this. If BSI ever hangs a control directly off a Thema, the
    // Praktik-level control template has nothing to attach it to and this fails
    // before the transform can produce an orphaned requirement.
    const depths = new Set(controls.map((c) => c.groupPath.length));
    expect([...depths]).toEqual([2]);
  });

  it('gives every control a unique id', () => {
    expect(new Set(controls.map((c) => c.control.id)).size).toBe(999);
  });

  it('titles every Thema and Praktik', () => {
    expect(groups.every((g) => g.group.title.trim().length > 0)).toBe(true);
  });
});

describe('Grundschutz++ catalog — props we map onto tags', () => {
  const controls = flattenControls(gspp);

  it('carries sec_level on all 999, split 772 normal-SdT / 227 erhöht', () => {
    const levels = controls.map((c) => propValue(c.control.props, 'sec_level'));
    expect(levels.filter((l) => l === 'normal-SdT')).toHaveLength(772);
    expect(levels.filter((l) => l === 'erhöht')).toHaveLength(227);
    expect(levels.filter((l) => l === undefined)).toHaveLength(0);
  });

  it('carries effort_level 0-5 on all 999', () => {
    const efforts = controls.map((c) => propValue(c.control.props, 'effort_level'));
    expect(efforts.filter((e) => e === undefined)).toHaveLength(0);
    expect(new Set(efforts)).toEqual(new Set(['0', '1', '2', '3', '4', '5']));
  });

  it("ships its own `tags` prop on 470 controls — the reason ours are namespaced", () => {
    // D2. BSI's values would collide with unprefixed matproof tags.
    expect(controls.filter((c) => propValue(c.control.props, 'tags') !== undefined)).toHaveLength(470);
  });
});

describe('Grundschutz++ catalog — prose', () => {
  const controls = flattenControls(gspp);

  it('gives all 999 controls a non-empty statement', () => {
    const withStatement = controls.filter((c) => findPart(c.control, 'statement')?.prose?.trim());
    expect(withStatement).toHaveLength(999);
  });

  it('gives 997 of 999 a guidance part — the prose phase 1 drops', () => {
    // Recorded so the day we add a column for it, the expected count is here.
    const withGuidance = controls.filter((c) => findPart(c.control, 'guidance')?.prose?.trim());
    expect(withGuidance).toHaveLength(997);
  });

  it('resolves every statement with zero unresolved inserts', () => {
    const resolved = controls.map((c) => controlStatement(c, gspp.params));
    expect(resolved.filter((r) => r === undefined)).toHaveLength(0);
    expect(resolved.filter((r) => r!.includes('{{'))).toHaveLength(0);
  });

  it('resolves all 221 param inserts from the controls own params', () => {
    const pattern = /\{\{\s*insert:/g;
    const total = controls.reduce(
      (n, c) => n + (findPart(c.control, 'statement')?.prose?.match(pattern)?.length ?? 0),
      0,
    );
    expect(total).toBe(221);

    // No insert reaches for a group- or catalog-level param today. Asserting it
    // means a BSI change to param scoping shows up as a failure here rather than
    // as a subtly different requirement description.
    const needsOuterScope = controls.filter((c) => {
      const prose = findPart(c.control, 'statement')?.prose;
      if (!prose?.includes('{{')) return false;
      const own = new Set((c.control.params ?? []).map((p) => p.id));
      return [...prose.matchAll(/\{\{\s*insert:\s*param\s*,\s*([^}\s]+)\s*\}\}/g)].some(
        (m) => !own.has(m[1]!),
      );
    });
    expect(needsOuterScope).toHaveLength(0);
  });
});

describe('Grundschutz++ catalog — review intervals BSI left blank', () => {
  const controls = flattenControls(gspp);

  it('leaves 219 of 221 params without a value', () => {
    // This is the load-bearing fact behind the cadence tag. BSI built the
    // interval slots and filled almost none of them, because the Prüfintervall
    // is the institution's decision. If a refresh starts populating them, the
    // tag's meaning changes and this fails first.
    const params = controls.flatMap((c) => c.control.params ?? []);
    expect(params).toHaveLength(221);
    expect(params.filter((p) => p.values && p.values.length > 0)).toHaveLength(2);
  });

  it('carries 84 unquantified cadence params, one each on 84 controls', () => {
    const tagged = controls.filter((c) => cadenceParams(c).length > 0);
    expect(tagged).toHaveLength(84);
    expect(tagged.flatMap((c) => cadenceParams(c))).toHaveLength(84);
  });

  it('labels 68 of them exactly `regelmäßig` — the word we render, never a number', () => {
    // We never substitute a concrete interval for BSI's word. The label reaches
    // the customer verbatim through resolveParamInserts; the tag is only a hook
    // for the deadline layer to hang a customer-set value off later.
    const labels = controls.flatMap((c) => cadenceParams(c)).map((p) => p.label);
    expect(labels.filter((l) => l === 'regelmäßig')).toHaveLength(68);
    expect(labels.filter((l) => l === undefined)).toHaveLength(0);
  });

  it('renders the label into the statement rather than dropping the insert', () => {
    const ums = controls.find((c) => c.control.id === 'UMS.1.1')!;
    expect(cadenceParams(ums).map((p) => p.id)).toEqual(['ums.1.1-prm1']);
    expect(controlStatement(ums, gspp.params)).toContain('regelmäßig');
  });
});

describe('Lieferkettensicherheit catalog — the subset invariant', () => {
  const lksControls = flattenControls(lks);
  const gsppById = new Map(flattenControls(gspp).map((c) => [c.control.id, c]));

  it('is 145 controls, 83 of them top-level', () => {
    expect(lksControls).toHaveLength(145);
    expect(lksControls.filter((c) => c.depth === 0)).toHaveLength(83);
  });

  it('is a strict id subset of Grundschutz++ — which is why it ships as a tag, not a framework', () => {
    // D5. Every LKS id already exists in GS++, so a separate framework would
    // duplicate 145 requirements we already ship.
    const missing = lksControls.filter((c) => !gsppById.has(c.control.id));
    expect(missing.map((c) => c.control.id)).toEqual([]);
  });

  it('carries identical statement prose to Grundschutz++ for every shared control', () => {
    const divergent = lksControls.filter((c) => {
      const mine = controlStatement(c, lks.params);
      const theirs = controlStatement(gsppById.get(c.control.id)!, gspp.params);
      return mine !== theirs;
    });
    expect(divergent.map((c) => c.control.id)).toEqual([]);
  });
});
