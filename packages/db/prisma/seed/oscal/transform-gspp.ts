/**
 * Transform the vendored BSI Grundschutz++ OSCAL catalog into seed primitives.
 *
 *   bun packages/db/prisma/seed/oscal/transform-gspp.ts
 *
 * Reads `vendor/Grundschutz++-catalog.json` (+ `vendor/Lieferkettensicherheit-catalog.json`
 * for the supply-chain tag) and rewrites the Grundschutz++ slice of:
 *
 *   ../primitives/FrameworkEditorFramework.json         +1 framework
 *   ../primitives/FrameworkEditorRequirement.json       +999 requirements
 *   ../primitives/FrameworkEditorControlTemplate.json   +139 control templates
 *   ../relations/_FrameworkEditorControlTemplateToFrameworkEditorRequirement.json  +999 links
 *
 * Touches no other framework's rows: every write drops the rows this script
 * owns (by id / id prefix) and re-appends them, so re-running after a BSI
 * refresh is a reviewable diff rather than an append-only pile.
 *
 * Deterministic by construction — no timestamps read from the clock — so a run
 * that changes nothing produces a zero-line diff.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  cadenceParams,
  controlStatement,
  flattenControls,
  leafGroups,
  parseCatalogJson,
  propValue,
  propValues,
  type FlatControl,
  type OscalCatalogBody,
} from '@matproof/oscal';

const HERE = dirname(fileURLToPath(import.meta.url));
const VENDOR_DIR = join(HERE, 'vendor');
const PRIMITIVES_DIR = join(HERE, '..', 'primitives');
const RELATIONS_DIR = join(HERE, '..', 'relations');

const FRAMEWORK_ID = 'frk_gspp_bsi_2026';
const REQUIREMENT_PREFIX = 'frk_rq_gspp_';
const CONTROL_TEMPLATE_PREFIX = 'frk_ct_gspp_';

/**
 * Fixed, not `new Date()`. These rows are generated content: a clock-derived
 * timestamp would make every re-run a 1,100-row diff with no semantic change,
 * which is exactly what makes a BSI refresh unreviewable.
 */
const SEED_TIMESTAMP = '2026-07-27 08:00:00.000';

/** `GC.1.1` → `gc_1_1`. Verified injective across all 999 control and 139 group ids. */
function slug(id: string): string {
  return id
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

const requirementId = (controlId: string) => `${REQUIREMENT_PREFIX}${slug(controlId)}`;
const controlTemplateId = (groupId: string) => `${CONTROL_TEMPLATE_PREFIX}${slug(groupId)}`;

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

/** Two-space JSON with a trailing newline — the shape the existing primitives are in. */
function writeJson(path: string, value: unknown): void {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
}

function loadCatalog(filename: string): OscalCatalogBody {
  return parseCatalogJson(readFileSync(join(VENDOR_DIR, filename), 'utf8'), filename);
}

interface SeedRow {
  id: string;
  [key: string]: unknown;
}

/** Drop the rows this script owns, keep everything else in its existing order, append ours. */
function replaceOwnedRows(existing: SeedRow[], owned: (id: string) => boolean, rows: SeedRow[]): SeedRow[] {
  return [...existing.filter((row) => !owned(String(row.id))), ...rows];
}

/**
 * Namespaced tags (D2).
 *
 * The namespace is not decoration: BSI ships its own `tags` prop on 470
 * controls, and unprefixed values would collide with matproof's own tag
 * vocabulary the moment someone filters on one.
 */
function tagsFor(entry: FlatControl, supplyChainIds: Set<string>): string[] {
  const [thema, praktik] = entry.groupPath;
  const tags: string[] = [];

  if (thema?.id) tags.push(`gspp:thema:${thema.id}`);
  if (praktik?.id) tags.push(`gspp:praktik:${praktik.id}`);

  const secLevel = propValue(entry.control.props, 'sec_level');
  if (secLevel) tags.push(`gspp:sec_level:${secLevel}`);

  const effort = propValue(entry.control.props, 'effort_level');
  if (effort) tags.push(`gspp:effort_level:${effort}`);

  // A review interval BSI declined to quantify. 84 of the catalog's 221 params
  // are an interval slot with an empty `values` — deliberately empty, because
  // the Prüfintervall is the adopting institution's decision. The tag carries
  // the param id so a later deadline layer can address the exact slot; the
  // label ("regelmäßig") already reaches the customer verbatim inside the
  // description. We never substitute a number BSI did not publish.
  for (const param of cadenceParams(entry)) tags.push(`gspp:cadence:${param.id}`);

  // Lieferkettensicherheit is a BSI-published view over these same controls
  // (§ 30 Abs. 2 Nr. 4 BSIG), not a separate catalog — 145/145 of its ids are
  // already here. It ships as a tag rather than a duplicate framework (D5).
  if (supplyChainIds.has(entry.control.id)) tags.push('gspp:topic:lieferkettensicherheit');

  // BSI's own free-text tags. Multi-valued as one comma-joined string.
  for (const raw of propValues(entry.control.props, 'tags')) {
    for (const value of raw.split(',')) {
      const trimmed = value.trim();
      if (trimmed) tags.push(`gspp:tag:${trimmed}`);
    }
  }

  return tags;
}

function main(): void {
  const gspp = loadCatalog('Grundschutz++-catalog.json');
  const supplyChain = loadCatalog('Lieferkettensicherheit-catalog.json');
  const supplyChainIds = new Set(flattenControls(supplyChain).map((e) => e.control.id));

  const controls = flattenControls(gspp);
  const praktiken = leafGroups(gspp);

  // Guard the premise of D1(a) before writing anything. One control template per
  // Praktik only works because every control sits under one; a BSI change that
  // hangs a control off a Thema would otherwise produce a requirement with no
  // control template, which is silently invisible in gap analysis.
  const orphans = controls.filter((entry) => entry.groupPath.length !== 2);
  if (orphans.length > 0) {
    throw new Error(
      `${orphans.length} control(s) are not exactly two groups deep — ` +
        `one control template per Praktik cannot cover them: ` +
        `${orphans.slice(0, 5).map((o) => o.control.id).join(', ')}`,
    );
  }

  const framework = {
    id: FRAMEWORK_ID,
    name: 'BSI Grundschutz++',
    description:
      'Grundschutz++ is the BSI\'s successor to the IT-Grundschutz-Kompendium, published as machine-readable OSCAL in the Stand-der-Technik-Bibliothek. 999 requirements across 20 Themen and 139 Praktiken. The BSI describes it as replacing ("loest ab") the Kompendium, but has published no date on which the Kompendium stops being valid and no date on which Grundschutz++ becomes binding; Edition 2023 remains applicable through a transition period of undeclared length. It is mandatory only for the Bundesverwaltung and public-law federal IT service providers (§ 44 in conjunction with § 29 Abs. 1 BSIG); § 30 BSIG prescribes no framework, so it is not a NIS2 obligation for companies. Certification per Grundschutz++ is available from 1 January 2027. Content status: BSI labels the repository a Beta and is still piloting; the 95 methodology controls (Themen GC, PERF, STM, UMS, VRB) have been renumbered wholesale three times in 2026 and should be treated as draft.',
    // BSI ships no releases, tags or changelog, so its `last-modified` is the
    // only version signal there is. Date portion only — the full timestamp
    // reads as noise in a framework picker.
    version: gspp.metadata['last-modified'].slice(0, 10),
    regulatoryBody: 'BSI',
    jurisdiction: 'DE',
    visible: true,
    createdAt: SEED_TIMESTAMP,
    updatedAt: SEED_TIMESTAMP,
  };

  const requirements = controls.map((entry, index) => {
    const description = controlStatement(entry, gspp.params);
    if (!description) {
      throw new Error(`control ${entry.control.id} has no statement prose`);
    }
    const [thema] = entry.groupPath;
    return {
      id: requirementId(entry.control.id),
      frameworkId: FRAMEWORK_ID,
      name: entry.control.title,
      identifier: entry.control.id,
      description,
      module: thema?.title,
      // Spaced so a later BSI insertion can be slotted in without renumbering
      // every row after it.
      sortOrder: (index + 1) * 10,
      // No enforcementDate: BSI has published no date on which any Grundschutz++
      // requirement becomes legally binding. Asserting one would be inventing it.
      tags: tagsFor(entry, supplyChainIds),
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  });

  // Counted from the flattened controls, not `group.controls`: the latter is
  // direct children only and would undercount every Praktik with nested
  // sub-requirements (651 of 999 controls are top-level).
  const controlsPerPraktik = new Map<string, number>();
  for (const entry of controls) {
    const praktikId = entry.groupPath[1]!.id!;
    controlsPerPraktik.set(praktikId, (controlsPerPraktik.get(praktikId) ?? 0) + 1);
  }

  const controlTemplates = praktiken.map(({ group, ancestors }) => {
    const thema = ancestors[0];
    return {
      id: controlTemplateId(group.id!),
      name: `${group.id} ${group.title}`,
      description: `BSI Grundschutz++ Praktik ${group.id} "${group.title}"${
        thema ? ` (Thema ${thema.id} ${thema.title})` : ''
      }. Covers the ${controlsPerPraktik.get(group.id!) ?? 0} Anforderungen published under this Praktik.`,
      createdAt: SEED_TIMESTAMP,
      updatedAt: SEED_TIMESTAMP,
    };
  });

  // A = control template, B = requirement. Every requirement links to the
  // template of the Praktik it sits under, including nested sub-requirements.
  const links = controls.map((entry) => ({
    A: controlTemplateId(entry.groupPath[1]!.id!),
    B: requirementId(entry.control.id),
  }));

  const frameworksPath = join(PRIMITIVES_DIR, 'FrameworkEditorFramework.json');
  const requirementsPath = join(PRIMITIVES_DIR, 'FrameworkEditorRequirement.json');
  const controlTemplatesPath = join(PRIMITIVES_DIR, 'FrameworkEditorControlTemplate.json');
  const linksPath = join(
    RELATIONS_DIR,
    '_FrameworkEditorControlTemplateToFrameworkEditorRequirement.json',
  );

  writeJson(
    frameworksPath,
    replaceOwnedRows(readJson<SeedRow[]>(frameworksPath), (id) => id === FRAMEWORK_ID, [framework]),
  );
  writeJson(
    requirementsPath,
    replaceOwnedRows(
      readJson<SeedRow[]>(requirementsPath),
      (id) => id.startsWith(REQUIREMENT_PREFIX),
      requirements,
    ),
  );
  writeJson(
    controlTemplatesPath,
    replaceOwnedRows(
      readJson<SeedRow[]>(controlTemplatesPath),
      (id) => id.startsWith(CONTROL_TEMPLATE_PREFIX),
      controlTemplates,
    ),
  );

  const existingLinks = readJson<{ A: string; B: string }[]>(linksPath);
  writeJson(linksPath, [
    ...existingLinks.filter((pair) => !String(pair.B).startsWith(REQUIREMENT_PREFIX)),
    ...links,
  ]);

  console.log(`Grundschutz++ transform — catalog ${gspp.metadata['last-modified']}`);
  console.log(`  ✓ 1 framework ${FRAMEWORK_ID}`);
  console.log(`  ✓ ${requirements.length} requirements`);
  console.log(`  ✓ ${controlTemplates.length} control templates (one per Praktik)`);
  console.log(`  ✓ ${links.length} template↔requirement links`);
  console.log(
    `  ✓ ${requirements.filter((r) => r.tags.includes('gspp:topic:lieferkettensicherheit')).length}` +
      ' tagged Lieferkettensicherheit',
  );
  console.log(
    `  ✓ ${requirements.filter((r) => r.tags.some((t) => t.startsWith('gspp:cadence:'))).length}` +
      ' carry an unquantified review interval',
  );
}

main();
