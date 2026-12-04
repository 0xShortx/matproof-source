import { describe, expect, it } from 'vitest';
import {
  DORA_APPLICATION_DATE,
  DORA_CRITICAL_ANCHORS,
  DORA_FRAMEWORK_ID,
  DORA_MODULES,
  deriveAll,
  inferScopeTags,
  moduleOf,
  regulatorySortKey,
  type DoraRequirementRow,
} from '../../../../../packages/db/prisma/seed/dora-metadata';
import requirementsJson from '../../../../../packages/db/prisma/seed/primitives/FrameworkEditorRequirement.json';

type SeedRow = DoraRequirementRow & {
  module?: string;
  severity?: string;
  sortOrder?: number;
  tags?: string[];
  enforcementDate?: string;
};

const allRows = requirementsJson as unknown as SeedRow[];
const doraRows = allRows.filter((r) => r.frameworkId === DORA_FRAMEWORK_ID);

/**
 * Expected cluster sizes. These are asserted rather than computed so that a
 * change to the mapping rules shows up as a failing test with a readable diff,
 * not as a silently different framework.
 */
const EXPECTED_MODULE_COUNTS: Record<string, number> = {
  '01 Governance and Management Body': 12,
  '02 ICT Risk Management Framework': 15,
  '03 ICT Protection and Prevention': 20,
  '04 Business Continuity and Recovery': 18,
  '05 Incident Management and Reporting': 26,
  '06 Digital Operational Resilience Testing': 13,
  '07 Threat-Led Penetration Testing (TLPT)': 39,
  '08 ICT Third-Party Risk': 31,
  '09 Register of Information': 3,
  '10 Simplified Regime and Information Sharing': 6,
};

describe('DORA requirement metadata in the seed', () => {
  it('ships exactly 183 DORA requirements', () => {
    expect(doraRows).toHaveLength(183);
  });

  it('gives every DORA requirement a module, a severity and a sort order', () => {
    const missing = doraRows.filter((r) => !r.module || !r.severity || r.sortOrder === undefined);
    expect(missing.map((r) => r.id)).toEqual([]);
  });

  it('uses only the ten agreed modules', () => {
    const used = new Set(doraRows.map((r) => r.module));
    expect([...used].sort()).toEqual([...DORA_MODULES].sort());
  });

  it('matches the expected cluster sizes', () => {
    const counts: Record<string, number> = {};
    for (const row of doraRows) counts[row.module!] = (counts[row.module!] ?? 0) + 1;
    expect(counts).toEqual(EXPECTED_MODULE_COUNTS);
  });

  it('uses only the four known severities', () => {
    const used = new Set(doraRows.map((r) => r.severity));
    expect([...used].sort()).toEqual(['critical', 'high', 'low', 'medium']);
  });

  it('keeps critical scarce enough to be a priority order', () => {
    const counts: Record<string, number> = {};
    for (const row of doraRows) counts[row.severity!] = (counts[row.severity!] ?? 0) + 1;
    expect(counts).toEqual({ critical: 19, high: 101, medium: 59, low: 4 });
    // Rating whole articles critical put 79 of 183 at critical, which is not a
    // priority order. Anything over about a fifth means the model has drifted.
    expect(counts.critical / doraRows.length).toBeLessThan(0.2);
  });

  it('marks exactly the anchor obligations as critical', () => {
    const critical = doraRows.filter((r) => r.severity === 'critical').map((r) => r.id);
    expect(new Set(critical)).toEqual(DORA_CRITICAL_ANCHORS);
  });

  it('rates conditional requirements as medium, never critical', () => {
    // Cat 1-2 rows may not apply to a given entity at all, so they must never
    // outrank an obligation that applies unconditionally.
    const conditional = doraRows.filter((r) => r.tags?.includes('Cat 1-2'));
    expect(conditional).toHaveLength(46);
    expect(conditional.every((r) => r.severity === 'medium')).toBe(true);
  });

  it('carries the proportionality scope tag on every row', () => {
    const counts: Record<string, number> = {};
    for (const row of doraRows) {
      expect(row.tags, row.id).toHaveLength(1);
      const tag = row.tags![0];
      counts[tag] = (counts[tag] ?? 0) + 1;
    }
    // These drive the "filter to your category" view: a non-designated entity
    // drops the 46 Cat 1-2 rows, of which 31 are TLPT.
    expect(counts).toEqual({ All: 135, 'Cat 1-2': 46, 'Cat 3': 2 });
  });

  it('marks all 31 TLPT RTS rows as Cat 1-2', () => {
    const tlpt = doraRows.filter((r) => r.id.startsWith('frk_rq_dora_tlpt'));
    expect(tlpt).toHaveLength(31);
    expect(tlpt.every((r) => r.tags?.[0] === 'Cat 1-2')).toBe(true);
  });

  it('rates Article 45 information sharing as low, because DORA makes it voluntary', () => {
    const art45 = doraRows.filter((r) => r.id.startsWith('frk_rq_dora_ch6_art45'));
    expect(art45).toHaveLength(4);
    expect(art45.every((r) => r.severity === 'low')).toBe(true);
  });

  it('rates the register of information as critical', () => {
    const register = doraRows.filter((r) => r.module === '09 Register of Information');
    expect(register.map((r) => r.id).sort()).toEqual([
      'frk_rq_dora_ch5_art28_3_01',
      'frk_rq_dora_ch5_art28_4_01',
      'frk_rq_dora_its_reg_01',
    ]);
    expect(register.every((r) => r.severity === 'critical')).toBe(true);
  });

  it('stamps the DORA application date on article rows only', () => {
    for (const row of doraRows) {
      const isArticleRow = /^DORA-Art\./.test(row.identifier ?? '');
      if (isArticleRow) {
        expect(row.enforcementDate, row.id).toBe(DORA_APPLICATION_DATE);
      } else {
        // RTS and ITS instruments each have their own date; we do not guess them.
        expect(row.enforcementDate, row.id).toBeUndefined();
      }
    }
  });

  it('sorts by module then by position within the module', () => {
    const orders = doraRows.map((r) => r.sortOrder!);
    expect(new Set(orders).size).toBe(orders.length);
    for (const row of doraRows) {
      const moduleIndex = DORA_MODULES.indexOf(row.module as (typeof DORA_MODULES)[number]);
      expect(Math.floor(row.sortOrder! / 1000), row.id).toBe(moduleIndex);
    }
  });

  it('is in sync with the derivation module (seed JSON is not stale)', () => {
    const derived = deriveAll(allRows);
    expect(derived.size).toBe(183);
    for (const row of doraRows) {
      const meta = derived.get(row.id)!;
      expect(row.module, row.id).toBe(meta.module);
      expect(row.severity, row.id).toBe(meta.severity);
      expect(row.sortOrder, row.id).toBe(meta.sortOrder);
      expect(row.tags, row.id).toEqual(meta.tags);
      expect(row.enforcementDate ?? null, row.id).toBe(meta.enforcementDate);
    }
  });

  it('does not leak the DORA clusters into any other framework', () => {
    // Other frameworks carry their own module metadata (EU AI Act, NIS2-DE,
    // BSI Grundschutz). What must never happen is a DORA module string
    // appearing on a row that is not a DORA requirement.
    const doraModules = new Set<string>(DORA_MODULES);
    const leaked = allRows.filter(
      (r) => r.frameworkId !== DORA_FRAMEWORK_ID && doraModules.has(r.module ?? ''),
    );
    expect(leaked.map((r) => `${r.frameworkId}/${r.id}`)).toEqual([]);
  });
});

/**
 * Production carries 86 DORA requirements that are not in the seed: an older
 * pillar-numbered generation plus rows added through the framework editor.
 * None carries a scope prefix, so their proportionality has to be inferred.
 */
describe('scope tag inference for rows outside the seed', () => {
  const seedRow = (id: string, identifier: string, name: string): DoraRequirementRow => ({
    id,
    frameworkId: DORA_FRAMEWORK_ID,
    identifier,
    name,
  });

  const withSeed = (extraRows: DoraRequirementRow[]) =>
    inferScopeTags([...(doraRows as DoraRequirementRow[]), ...extraRows]);

  it('inherits the tag of the same identifier', () => {
    const row = seedRow('x1', 'DORA-Art.28(3)', 'Register of Information');
    expect(withSeed([row]).get('x1')).toBe('All');
  });

  it('inherits from the enclosing paragraph', () => {
    // Art. 16(2) is Cat 3 in the seed; its sub-points are the same regime.
    const row = seedRow(
      'x2',
      'DORA-Art.16(2)(a)',
      '[Ch II] Article 16(2)(a) - Simplified Framework',
    );
    expect(withSeed([row]).get('x2')).toBe('Cat 3');
  });

  it('normalises dot notation so the two id generations meet', () => {
    // The seed writes DORA-Art.6(4); the pillar rows write DORA-Art.6.4.
    const row = seedRow('x3', 'DORA-Art.6.4', 'Independent ICT Control Function');
    expect(withSeed([row]).get('x3')).toBe('Cat 1-2');
  });

  it('refuses to guess when an article mixes scopes', () => {
    // Art. 6 holds both All rows and the Cat 1-2 carve-out at 6(4), so the
    // article alone proves nothing. Guessing would sell a carve-out as
    // universal. The name here matches no seed row, so only the article rule
    // could fire.
    const row = seedRow('x4', 'DORA-Art.6', 'Multi-Vendor ICT Strategy Considerations');
    expect(withSeed([row]).has('x4')).toBe(false);
  });

  it('prefers a name match over the article, which is weaker evidence', () => {
    // Art. 6 is mixed, so the article rule would refuse. But the pillar row
    // duplicates a seed row's name verbatim, and that is stronger evidence.
    const row = seedRow('x6', 'DORA-Art.6', 'ICT Risk Management Framework');
    expect(withSeed([row]).get('x6')).toBe('All');
  });

  it('never reads an RTS article number as a DORA article number', () => {
    // Regression: "RTS 2024/1774 Art. 16" is business continuity. DORA Art. 16
    // is the simplified regime for small entities. Conflating them labelled a
    // universal requirement Cat 3.
    const row = seedRow(
      'x5',
      'DORA-RTS-Art.16',
      '[RTS] RTS 2024/1774 Art. 16 - ICT Business Continuity',
    );
    expect(withSeed([row]).has('x5')).toBe(false);
  });

  it('leaves the seed rows exactly as they are', () => {
    const inferred = inferScopeTags(doraRows as DoraRequirementRow[]);
    expect(inferred.size).toBe(0);
  });
});

describe('placement and ordering of rows outside the seed', () => {
  const row = (identifier: string, name: string): DoraRequirementRow => ({
    id: 'probe',
    frameworkId: DORA_FRAMEWORK_ID,
    identifier,
    name,
  });

  it('places an RTS row by its instrument, not by its article number', () => {
    expect(
      moduleOf(row('DORA-RTS-Art.16', '[RTS] RTS 2024/1774 Art. 16 - ICT Business Continuity')),
    ).toBe('03 ICT Protection and Prevention');
    expect(moduleOf(row('DORA-ITS-Annex', 'ITS 2024/2956 register templates'))).toBe(
      '09 Register of Information',
    );
  });

  it('orders a cluster by article, then paragraph, then sub-point', () => {
    const ids = [
      'DORA-Art.6',
      'DORA-Art.5(2)(b)',
      'DORA-Art.5',
      'DORA-Art.5(2)',
      'DORA-Art.5(2)(a)',
    ];
    const sorted = [...ids].sort((a, b) => {
      const ka = regulatorySortKey(row(a, a));
      const kb = regulatorySortKey(row(b, b));
      for (let i = 0; i < Math.max(ka.length, kb.length); i += 1) {
        const diff = (ka[i] ?? -1) - (kb[i] ?? -1);
        if (diff !== 0) return diff;
      }
      return 0;
    });
    expect(sorted).toEqual([
      'DORA-Art.5',
      'DORA-Art.5(2)',
      'DORA-Art.5(2)(a)',
      'DORA-Art.5(2)(b)',
      'DORA-Art.6',
    ]);
  });

  it('sorts rows with no article after the articles', () => {
    expect(regulatorySortKey(row('DORA-GOV-CIF', 'Critical Function Identification'))[0]).toBe(
      9999,
    );
  });
});
