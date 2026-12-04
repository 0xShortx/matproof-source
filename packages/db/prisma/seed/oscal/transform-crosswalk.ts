/**
 * Transform the vendored BSI ISO 27001 Annex A ↔ Grundschutz++ crosswalk into
 * `RequirementCrosswalk` seed rows.
 *
 *   bun packages/db/prisma/seed/oscal/transform-crosswalk.ts
 *
 * Reads `vendor/ISO27001-AnnexA-to-GS++-mapping.json` and rewrites the ISO→GS++
 * slice of `../primitives/RequirementCrosswalk.json`.
 *
 * Owns only rows whose id starts with `cwlk_iso27001_to_gspp_`; every other
 * crosswalk row is preserved in its existing order. Deterministic — no clock
 * reads — so a run that changes nothing produces a zero-line diff.
 *
 * WHAT THIS CANNOT DO. BSI publishes the same crosswalk against IT-Grundschutz
 * 2023 as well, and that half is not buildable here: `sourceRequirementId` is a
 * foreign key to `FrameworkEditorRequirement`, IT-Grundschutz 2023 exists in
 * this database as `BsiBaustein` rows rather than a framework, and the BSI file
 * addresses it at sub-Anforderung granularity (`NET.1.1.A2-UA.4`) that we do not
 * model at all. Only the ISO half ships.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flattenMaps, parseMappingJson, type FlatMapEntry } from '@matproof/oscal';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR_DIR = join(HERE, 'vendor');
const PRIMITIVES_DIR = join(HERE, '..', 'primitives');

const MAPPING_FILE = 'ISO27001-AnnexA-to-GS++-mapping.json';

const ISO_FRAMEWORK_ID = 'frk_681ecc34e85064efdbb76993';
const GSPP_FRAMEWORK_ID = 'frk_gspp_bsi_2026';
const GSPP_REQUIREMENT_PREFIX = 'frk_rq_gspp_';
const CROSSWALK_PREFIX = 'cwlk_iso27001_to_gspp_';

/** Same fixed stamp the Grundschutz++ transform uses, for the same reason. */
const SEED_TIMESTAMP = '2026-07-27 08:00:00.000';

/**
 * BSI's OSCAL relationship vocabulary → our `EvidenceInheritance`.
 *
 * This is the load-bearing decision in the whole file, and getting it backwards
 * would overstate a customer's compliance posture. Direction: the BSI file's
 * sources are ISO controls and its targets are Grundschutz++ controls, so
 * `subset-of` reads "the ISO control is a subset of what Grundschutz++ demands"
 * — the ISO evidence is relevant, and the Grundschutz++ requirement stays open.
 *
 * Only `equivalent-to` / `equal-to` close a requirement. 262 of the 299 mapped
 * Grundschutz++ controls are `subset-of`, so flattening this distinction into a
 * single coverage percentage would tell a customer they are ~27% done when 2.6%
 * is actually satisfied. `EvidenceInheritance.partial` already renders as
 * "partially covered — review needed"; that is the honest surface.
 */
type Inheritance = 'full' | 'partial' | 'none';

const INHERITANCE_BY_RELATIONSHIP: Record<string, Inheritance | undefined> = {
  'equivalent-to': 'full',
  'equal-to': 'full',
  'subset-of': 'partial',
  'superset-of': 'full',
  'intersects-with': 'none',
};

/**
 * Grundschutz++ control ids the crosswalk references that no longer exist in
 * the vendored catalog.
 *
 * The crosswalk is dated 2026-05-27; the catalog is 2026-07-16. In between, on
 * 2026-06-30, BSI renumbered the methodology controls wholesale — which is why
 * 15 of these 22 are in GC and PERF. BSI has not reissued the crosswalk against
 * the new numbering.
 *
 * An unresolvable target is an error by default, because a silently dropped
 * mapping is a silently wrong coverage number. This allowlist is the escape
 * hatch, and it is deliberately a literal list rather than a prefix rule: a
 * 23rd dangling id appearing after a BSI refresh breaks the build and lands on
 * a human, which is the property we want.
 */
const DANGLING_TARGETS_ALLOWED = new Set([
  // Renumbered by BSI on 2026-06-30 (Themen GC / PERF, still in active rewrite).
  'GC.10.2',
  'GC.6.1.2',
  'GC.6.1.3',
  'GC.6.1.4',
  'GC.7.1.3',
  'GC.8.1.1',
  'GC.8.1.1.1',
  'GC.8.1.3',
  'GC.8.1.4',
  'GC.9.1.2',
  'GC.9.1.3',
  'PERF.1.1.1',
  'PERF.5.1.4',
  'PERF.6.1.3',
  'PERF.7.1',
  // Withdrawn or renumbered in the content Themen between 05-27 and 07-16.
  'BER.5.1.2',
  'BER.7.1',
  'BER.7.15',
  'BER.7.6',
  'BER.7.8',
  'DET.3.1.13',
  'GEB.5.4',
]);

interface SeedRow {
  id: string;
  [key: string]: unknown;
}

interface RequirementRow extends SeedRow {
  frameworkId?: string;
  identifier?: string;
  name?: string;
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

/** `GC.1.1` → `gc_1_1`. Must stay identical to `transform-gspp.ts`'s slug. */
function slug(id: string): string {
  return id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

/**
 * Index the ISO 27001 Annex A requirements by their clause number.
 *
 * The BSI file addresses ISO controls bare (`5.1`, `8.34`). Our ISO rows carry
 * the clause two different ways depending on when the row was authored: four of
 * them set `identifier` to `A.5.2`-style, the other 89 leave `identifier` empty
 * and lead the `name` with `A.5.1 `. Both forms are matched on the full numeric
 * segment, so `5.1` cannot collide with `5.10`.
 */
function indexIsoAnnexA(requirements: RequirementRow[]): Map<string, string> {
  const byClause = new Map<string, string>();

  for (const row of requirements) {
    if (row.frameworkId !== ISO_FRAMEWORK_ID) continue;

    const fromIdentifier = /^A\.(\d+\.\d+)$/.exec((row.identifier ?? '').trim());
    const fromName = /^A\.(\d+\.\d+)(\s|$)/.exec((row.name ?? '').trim());
    const clause = fromIdentifier?.[1] ?? fromName?.[1];
    if (!clause) continue;

    const existing = byClause.get(clause);
    if (existing && existing !== row.id) {
      throw new Error(
        `ISO 27001 Annex A clause ${clause} resolves to two requirements ` +
          `(${existing}, ${row.id}) — the crosswalk cannot pick one`,
      );
    }
    byClause.set(clause, row.id);
  }

  return byClause;
}

/**
 * One crosswalk row per (ISO clause, Grundschutz++ control) pair, strongest
 * relationship winning.
 *
 * A pair can be asserted more than once: BSI splits its crosswalk into two
 * mapping blocks (Methodik and Stand-der-Technik-Kernel), and `flattenMaps`
 * fans an N×M entry out into N×M pairs. `RequirementCrosswalk` is `@@unique`
 * on (source, target), so duplicates have to collapse here rather than
 * exploding at insert time. Strongest wins: if BSI says a pair is both
 * `subset-of` and `equivalent-to`, the equivalence is the more specific claim.
 */
const INHERITANCE_RANK: Record<Inheritance, number> = { none: 0, partial: 1, full: 2 };

function main(): void {
  const mapping = parseMappingJson(
    readFileSync(join(VENDOR_DIR, MAPPING_FILE), 'utf8'),
    MAPPING_FILE,
  );

  const requirementsPath = join(PRIMITIVES_DIR, 'FrameworkEditorRequirement.json');
  const allRequirements = readJson<RequirementRow[]>(requirementsPath);

  const isoByClause = indexIsoAnnexA(allRequirements);
  const gsppRequirementIds = new Set(
    allRequirements.filter((r) => r.frameworkId === GSPP_FRAMEWORK_ID).map((r) => r.id),
  );

  if (gsppRequirementIds.size === 0) {
    throw new Error(
      `no ${GSPP_FRAMEWORK_ID} requirements in primitives — run oscal/transform-gspp.ts first`,
    );
  }

  const flat = flattenMaps(mapping);

  const unresolvedSources = new Set<string>();
  const danglingTargets = new Set<string>();
  const unexpectedRelationships = new Set<string>();

  interface Pending {
    sourceRequirementId: string;
    targetRequirementId: string;
    isoClause: string;
    gsppControlId: string;
    inheritance: Inheritance;
    relationship: string;
    entry: FlatMapEntry;
  }

  const byPair = new Map<string, Pending>();

  for (const item of flat) {
    const sourceRequirementId = isoByClause.get(item.sourceId);
    if (!sourceRequirementId) {
      unresolvedSources.add(item.sourceId);
      continue;
    }

    const targetRequirementId = `${GSPP_REQUIREMENT_PREFIX}${slug(item.targetId)}`;
    if (!gsppRequirementIds.has(targetRequirementId)) {
      danglingTargets.add(item.targetId);
      continue;
    }

    const inheritance = INHERITANCE_BY_RELATIONSHIP[item.relationship];
    if (!inheritance) {
      unexpectedRelationships.add(item.relationship);
      continue;
    }

    const key = `${sourceRequirementId} ${targetRequirementId}`;
    const existing = byPair.get(key);
    if (!existing || INHERITANCE_RANK[inheritance] > INHERITANCE_RANK[existing.inheritance]) {
      byPair.set(key, {
        sourceRequirementId,
        targetRequirementId,
        isoClause: item.sourceId,
        gsppControlId: item.targetId,
        inheritance,
        relationship: item.relationship,
        entry: item,
      });
    }
  }

  // Every ISO clause BSI names must exist on our side. If one does not, our ISO
  // framework is missing an Annex A control and the coverage number is short by
  // however many Grundschutz++ requirements hung off it.
  if (unresolvedSources.size > 0) {
    throw new Error(
      `${unresolvedSources.size} ISO 27001 clause(s) in ${MAPPING_FILE} do not resolve to a ` +
        `requirement in ${ISO_FRAMEWORK_ID}: ${[...unresolvedSources].slice(0, 10).join(', ')}`,
    );
  }

  const unexpectedDangling = [...danglingTargets].filter((id) => !DANGLING_TARGETS_ALLOWED.has(id));
  if (unexpectedDangling.length > 0) {
    throw new Error(
      `${unexpectedDangling.length} Grundschutz++ control id(s) in ${MAPPING_FILE} are not in the ` +
        `vendored catalog and are not in DANGLING_TARGETS_ALLOWED: ` +
        `${unexpectedDangling.slice(0, 10).join(', ')}. ` +
        `If BSI has reissued the crosswalk, re-vendor it; if BSI has renumbered again, add the ` +
        `ids to the allowlist with the date and reason.`,
    );
  }

  // An allowlisted id that stopped dangling means BSI reissued the crosswalk and
  // the entry is stale. Not fatal, but it should not rot silently.
  const staleAllowlist = [...DANGLING_TARGETS_ALLOWED].filter((id) => !danglingTargets.has(id));

  if (unexpectedRelationships.size > 0) {
    throw new Error(
      `${MAPPING_FILE} uses OSCAL relationship(s) with no EvidenceInheritance mapping: ` +
        `${[...unexpectedRelationships].join(', ')}`,
    );
  }

  const rows = [...byPair.values()]
    .sort((a, b) =>
      a.sourceRequirementId === b.sourceRequirementId
        ? a.targetRequirementId.localeCompare(b.targetRequirementId)
        : a.isoClause.localeCompare(b.isoClause, undefined, { numeric: true }),
    )
    .map((pending) => {
      const sources = pending.entry.entry.sources.length;
      const targets = pending.entry.entry.targets.length;
      const joint =
        sources > 1 || targets > 1
          ? ` BSI asserts this as one joint claim over ${sources} ISO control(s) and ` +
            `${targets} Grundschutz++ control(s); it is stored pairwise here.`
          : '';

      return {
        id: `${CROSSWALK_PREFIX}${slug(pending.isoClause)}_${slug(pending.gsppControlId)}`,
        sourceRequirementId: pending.sourceRequirementId,
        targetRequirementId: pending.targetRequirementId,
        evidenceInheritance: pending.inheritance,
        rationale:
          `BSI maps ISO/IEC 27001:2022 Annex A ${pending.isoClause} to Grundschutz++ ` +
          `${pending.gsppControlId} as "${pending.relationship}". ` +
          (pending.inheritance === 'full'
            ? 'The two are equivalent, so evidence satisfying the ISO control satisfies this requirement.'
            : pending.inheritance === 'partial'
              ? 'Grundschutz++ demands more than the ISO control does, so the ISO evidence is a starting point and this requirement stays open until the additional artifacts exist.'
              : 'The two address the same theme without either containing the other; the mapping is for discoverability and the auditor forms their own judgement.'),
        curatorNotes:
          `Generated from ${MAPPING_FILE} (BSI, version ` +
          `${mapping.metadata.version ?? 'unknown'}, last-modified ` +
          `${mapping.metadata['last-modified']}) by oscal/transform-crosswalk.ts. ` +
          `OSCAL relationship "${pending.relationship}".${joint}`,
        createdAt: SEED_TIMESTAMP,
        updatedAt: SEED_TIMESTAMP,
      };
    });

  const crosswalkPath = join(PRIMITIVES_DIR, 'RequirementCrosswalk.json');
  const existing = readJson<SeedRow[]>(crosswalkPath);
  writeJson(crosswalkPath, [
    ...existing.filter((row) => !String(row.id).startsWith(CROSSWALK_PREFIX)),
    ...rows,
  ]);

  // Per Grundschutz++ requirement, the strongest inheritance any ISO control
  // grants it. Reported rather than the raw row split because that is what the
  // customer actually sees: one requirement fed by three `subset-of` ISO
  // controls is still one open requirement, not three.
  const strongestByTarget = new Map<string, Inheritance>();
  for (const row of rows) {
    const current = strongestByTarget.get(row.targetRequirementId);
    if (!current || INHERITANCE_RANK[row.evidenceInheritance] > INHERITANCE_RANK[current]) {
      strongestByTarget.set(row.targetRequirementId, row.evidenceInheritance);
    }
  }

  const byInheritance: Record<Inheritance, number> = { full: 0, partial: 0, none: 0 };
  for (const inheritance of strongestByTarget.values()) byInheritance[inheritance] += 1;

  const distinctSources = new Set(rows.map((r) => r.sourceRequirementId));

  console.log(
    `ISO 27001 → Grundschutz++ crosswalk — mapping ${mapping.metadata['last-modified']}`,
  );
  console.log(`  ✓ ${rows.length} crosswalk rows`);
  console.log(`  ✓ ${distinctSources.size} of ${isoByClause.size} ISO Annex A controls carry over`);
  console.log(
    `  ✓ ${strongestByTarget.size} Grundschutz++ requirements touched — ` +
      `${byInheritance.full} satisfied, ${byInheritance.partial} partial, ${byInheritance.none} thematic`,
  );
  console.log(`  · ${danglingTargets.size} allowlisted dangling target(s) skipped`);
  if (staleAllowlist.length > 0) {
    console.log(
      `  ! ${staleAllowlist.length} allowlist entr(ies) no longer dangle and can be removed: ` +
        `${staleAllowlist.join(', ')}`,
    );
  }
}

main();
