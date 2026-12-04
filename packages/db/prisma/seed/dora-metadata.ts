/**
 * DORA requirement metadata: cluster (module), severity, scope tags, sort order.
 *
 * The DORA framework ships 183 requirements. Without a `module` they render as
 * one flat list, which is not how a DORA programme is actually run — real
 * projects cut the regulation into 7 to 10 themes. This module is the single
 * source of truth for that cut.
 *
 * Two consumers:
 *   1. `apply-dora-metadata.ts` bakes the derived values into the committed
 *      seed JSON (`primitives/FrameworkEditorRequirement.json`).
 *   2. `dora-metadata.test.ts` asserts the committed JSON matches this file.
 *
 * The module string carries a numeric prefix so that the existing
 * alphabetical grouping in FrameworkRequirements.tsx renders regulatory
 * order without any UI change.
 */

export const DORA_FRAMEWORK_ID = 'frk_dora_2022_2554';

/**
 * DORA has applied since 17 January 2025 (Regulation (EU) 2022/2554 Art. 64).
 * Written in the seed's house date format so `datePreprocess` in
 * `frameworkEditorSchemas.ts` coerces it to a valid ISO datetime.
 */
export const DORA_APPLICATION_DATE = '2025-01-17 00:00:00.000';

export const DORA_MODULES = [
  '01 Governance and Management Body',
  '02 ICT Risk Management Framework',
  '03 ICT Protection and Prevention',
  '04 Business Continuity and Recovery',
  '05 Incident Management and Reporting',
  '06 Digital Operational Resilience Testing',
  '07 Threat-Led Penetration Testing (TLPT)',
  '08 ICT Third-Party Risk',
  '09 Register of Information',
  '10 Simplified Regime and Information Sharing',
] as const;

export type DoraModule = (typeof DORA_MODULES)[number];

export type DoraSeverity = 'critical' | 'high' | 'medium' | 'low';

export interface DoraRequirementRow {
  id: string;
  frameworkId: string;
  name: string;
  identifier?: string;
  description?: string;
}

export interface DoraMetadata {
  module: DoraModule;
  severity: DoraSeverity;
  sortOrder: number;
  tags: string[];
  enforcementDate: string | null;
}

/** Article number from the identifier or the name, e.g. "DORA-Art.28(3)" -> 28. */
export function articleOf(row: DoraRequirementRow): number | null {
  const haystack = `${row.identifier ?? ''} ${row.name}`;
  const match = haystack.match(/Art(?:icle)?\.?\s*(\d+)/);
  return match ? Number(match[1]) : null;
}

/**
 * The proportionality tags the seed carries as a name prefix.
 *
 * Whitelisted rather than "whatever is in the brackets": production also holds
 * requirements added through the framework editor whose names start with
 * `[Ch II]`, and a chapter number is not a scope. Letting those through would
 * put junk options in the scope filter.
 */
const SCOPE_TAGS = new Set(['All', 'Cat 1-2', 'Cat 3']);

/** Scope tag the seed carries as a name prefix: "[All]", "[Cat 1-2]", "[Cat 3]". */
export function scopeTagOf(row: DoraRequirementRow): string | null {
  const match = row.name.match(/^\[([^\]]+)\]/);
  return match && SCOPE_TAGS.has(match[1]) ? match[1] : null;
}

/**
 * Normalise an identifier so the two generations of DORA rows compare equal.
 * The seed writes `DORA-Art.6(4)`; the older pillar rows write `DORA-Art.6.4`.
 */
function normaliseIdentifier(identifier: string): string {
  return identifier.replace(
    /Art\.(\d+)((?:\.\d+)+)/,
    (_m, art: string, rest: string) =>
      `Art.${art}${rest
        .split('.')
        .filter(Boolean)
        .map((part) => `(${part})`)
        .join('')}`,
  );
}

/**
 * Every enclosing paragraph of an identifier, most specific first:
 * `DORA-Art.6(8)(a)` -> [`DORA-Art.6(8)(a)`, `DORA-Art.6(8)`, `DORA-Art.6`].
 */
function identifierChain(identifier: string): string[] {
  const chain = [identifier];
  let current = identifier;
  while (/\([^)]*\)$/.test(current)) {
    current = current.replace(/\([^)]*\)$/, '');
    chain.push(current);
  }
  return chain;
}

/** Requirement name with the scope prefix and the "Article 6(8) - " lead stripped. */
function bareName(name: string): string {
  return name
    .replace(/^\[[^\]]*\]\s*/, '')
    .replace(/^Article\s+[\d()a-z.]+\s*[-\u2013]\s*/i, '')
    .replace(/^[A-Z][a-z]+\s+-\s+/, '')
    .trim()
    .toLowerCase();
}

/**
 * Scope tags for rows that do not carry one in their name.
 *
 * Production holds 86 DORA requirements from two older generations. None of
 * them carries a `[All]` / `[Cat 1-2]` / `[Cat 3]` prefix, so proportionality
 * says nothing about them and the filter cannot place them. This infers the
 * tag from the rows that DO carry one, in decreasing order of confidence:
 *
 *   1. same identifier            `DORA-Art.28(3)` == `DORA-Art.28(3)`
 *   2. an enclosing paragraph     `DORA-Art.6(8)(a)` inherits `DORA-Art.6(8)`
 *   3. same requirement name      the pillar rows duplicate seed rows verbatim
 *   4. the article, but ONLY if every tagged row in it agrees
 *
 * Rule 4 is deliberately unanimous-or-nothing. Art. 6 and Art. 11 each mix
 * `All` and `Cat 1-2` (Art. 6(4) independent control function, for one), so
 * "same article, same scope" is false and would mislabel a carve-out as
 * universal. Anything unresolved keeps no tag and is surfaced in the UI as
 * unscoped rather than quietly folded into `All`.
 */
export function inferScopeTags(rows: DoraRequirementRow[]): Map<string, string> {
  const tagged = rows.filter((r) => scopeTagOf(r) !== null);

  const byIdentifier = new Map<string, string>();
  const byName = new Map<string, string>();
  const byArticle = new Map<number, Set<string>>();

  for (const row of tagged) {
    const tag = scopeTagOf(row)!;
    if (row.identifier) byIdentifier.set(normaliseIdentifier(row.identifier), tag);
    byName.set(bareName(row.name), tag);
    if (isDoraArticleIdentifier(row.identifier)) {
      const article = articleOf(row);
      if (article !== null) {
        if (!byArticle.has(article)) byArticle.set(article, new Set());
        byArticle.get(article)!.add(tag);
      }
    }
  }

  const inferred = new Map<string, string>();
  for (const row of rows) {
    if (scopeTagOf(row) !== null) continue;

    const chain = row.identifier ? identifierChain(normaliseIdentifier(row.identifier)) : [];
    const viaIdentifier = chain.find((candidate) => byIdentifier.has(candidate));
    if (viaIdentifier) {
      inferred.set(row.id, byIdentifier.get(viaIdentifier)!);
      continue;
    }

    const viaName = byName.get(bareName(row.name));
    if (viaName) {
      inferred.set(row.id, viaName);
      continue;
    }

    if (!isDoraArticleIdentifier(row.identifier)) continue;
    const article = articleOf(row);
    const tagsInArticle = article !== null ? byArticle.get(article) : undefined;
    if (tagsInArticle && tagsInArticle.size === 1) {
      inferred.set(row.id, [...tagsInArticle][0]);
    }
  }
  return inferred;
}

/** The RTS/ITS instruments the DORA framework carries, and the theme each serves. */
const INSTRUMENT_MODULES: [RegExp, DoraModule][] = [
  [/2024\/1774/, '03 ICT Protection and Prevention'],
  [/2024\/1772/, '05 Incident Management and Reporting'],
  [/2025\/301/, '05 Incident Management and Reporting'],
  [/2024\/1773/, '08 ICT Third-Party Risk'],
  [/2025\/532/, '08 ICT Third-Party Risk'],
  [/2025\/1190/, '07 Threat-Led Penetration Testing (TLPT)'],
  [/2024\/2956/, '09 Register of Information'],
];

/** The module implied by the RTS/ITS instrument a row cites, if it cites one. */
function instrumentOf(row: DoraRequirementRow): DoraModule | null {
  const haystack = `${row.identifier ?? ''} ${row.name}`;
  if (!/\b(RTS|ITS)\b/i.test(haystack)) return null;
  for (const [pattern, module] of INSTRUMENT_MODULES) if (pattern.test(haystack)) return module;
  return null;
}

/**
 * Does this identifier name an article of DORA itself?
 *
 * Only these may drive article-based scope inference. `DORA-RTS-Art.16` is
 * Article 16 of RTS 2024/1774, not DORA Article 16, and treating the two as
 * the same labelled a business-continuity requirement as `Cat 3`, the
 * simplified regime for small entities.
 */
function isDoraArticleIdentifier(identifier?: string | null): boolean {
  return /^DORA-Art\./.test(identifier ?? '');
}

/**
 * Which of the 10 themes a requirement belongs to, or null when the row cannot
 * be placed from its id or its article number.
 *
 * Prefix rules run before article rules: the RTS/ITS/TLPT/governance rows carry
 * their theme in the id, and some of them also mention an article number that
 * would otherwise send them to the wrong cluster.
 *
 * Returns null rather than throwing because this also runs against live
 * databases. Production holds 86 DORA requirements that are not in the seed —
 * an older pillar-numbered generation plus rows added through the framework
 * editor — and a customer can add their own. An unplaceable row is left alone,
 * never guessed at and never a crash.
 */
export function moduleOf(row: DoraRequirementRow): DoraModule | null {
  const { id } = row;
  const article = articleOf(row);

  // Art. 26 is "advanced testing based on TLPT" — it belongs with the TLPT RTS
  // rows, not with the general testing programme in Art. 24/25/27.
  if (id.startsWith('frk_rq_dora_tlpt') || article === 26) {
    return '07 Threat-Led Penetration Testing (TLPT)';
  }
  if (id.startsWith('frk_rq_dora_its_reg') || row.name.includes('Register')) {
    return '09 Register of Information';
  }
  if (id.startsWith('frk_rq_dora_gov')) return '01 Governance and Management Body';
  if (id.startsWith('frk_rq_dora_art16')) return '10 Simplified Regime and Information Sharing';
  if (id.startsWith('frk_rq_dora_rts_rmf')) return '03 ICT Protection and Prevention';
  if (id.startsWith('frk_rq_dora_rts_inc') || id.startsWith('frk_rq_dora_rts_rpt')) {
    return '05 Incident Management and Reporting';
  }
  if (id.startsWith('frk_rq_dora_rts_tprm') || id.startsWith('frk_rq_dora_rts_sub')) {
    return '08 ICT Third-Party Risk';
  }

  // Place an RTS/ITS row by WHICH instrument it belongs to, not by the article
  // number inside it. "RTS 2024/1774 Art. 16" is business continuity; reading
  // the 16 as DORA Art. 16 would file it under the simplified regime instead.
  // Keyed on the instrument so a row placed by hand in the framework editor
  // lands correctly without needing the seed's id prefix.
  const instrument = instrumentOf(row);
  if (instrument) return instrument;

  if (article === null) return null;
  if (article === 5) return '01 Governance and Management Body';
  if (article >= 6 && article <= 8) return '02 ICT Risk Management Framework';
  if (article === 9 || article === 10) return '03 ICT Protection and Prevention';
  if (article >= 11 && article <= 15) return '04 Business Continuity and Recovery';
  if (article === 16 || (article >= 17 && article <= 23))
    return '05 Incident Management and Reporting';
  if (article === 24 || article === 25 || article === 27)
    return '06 Digital Operational Resilience Testing';
  if (article >= 28 && article <= 44) return '08 ICT Third-Party Risk';
  if (article >= 45) return '10 Simplified Regime and Information Sharing';

  return null;
}

/**
 * The anchor obligations: the artefacts a supervisor opens first, and the ones
 * whose absence stops a file rather than generating a remark.
 *
 * This is a deliberate allow-list of 19 rows rather than a rule over whole
 * articles. Rating a whole article critical marked 79 of 183 requirements
 * critical, which is not a priority order, it is noise. The sub-paragraph rows
 * (Art. 18(1)(a) to (f), Art. 30(2)(a) to (i)) are detail inside an anchor, so
 * they sit one level below it at `high`.
 *
 * Reviewable on purpose: a DORA practitioner should be able to argue with this
 * list line by line.
 */
export const DORA_CRITICAL_ANCHORS = new Set([
  'frk_rq_dora_ch2_art5_1_01', // Art. 5(2) management body ultimate responsibility
  'frk_rq_dora_ch2_art6_1_01', // Art. 6(1) ICT risk management framework
  'frk_rq_dora_ch2_art6_8_01', // Art. 6(8) digital operational resilience strategy
  'frk_rq_dora_ch2_art11_1_01', // Art. 11(1) ICT business continuity policy
  'frk_rq_dora_ch2_art11_4_01', // Art. 11(4) ICT response and recovery plans
  'frk_rq_dora_ch2_art12_1_01', // Art. 12(1) backup policy
  'frk_rq_dora_ch3_art17_1_01', // Art. 17(1) incident management process
  'frk_rq_dora_ch3_art18_1_01', // Art. 18(1) incident classification criteria
  'frk_rq_dora_ch3_art19_1_01', // Art. 19(1) major incident reporting obligation
  'frk_rq_dora_ch3_art19_2_01', // Art. 19(2) initial notification timeline
  'frk_rq_dora_ch4_art24_1_01', // Art. 24(1) resilience testing programme
  'frk_rq_dora_ch5_art28_1_01', // Art. 28(1) third-party risk principles
  'frk_rq_dora_ch5_art28_3_01', // Art. 28(3) register of information
  'frk_rq_dora_ch5_art28_4_01', // Art. 28(4) register submission
  'frk_rq_dora_ch5_art30_1_01', // Art. 30(1) contractual written form
  'frk_rq_dora_its_reg_01', // ITS 2024/2956 register templates
  'frk_rq_dora_rts_rmf_01', // RTS 2024/1774 ICT security policy framework
  'frk_rq_dora_rts_inc_01', // RTS 2024/1772 major incident thresholds
  'frk_rq_dora_gov_cif_01', // critical-or-important function identification
]);

/**
 * Severity means "impact on a licence file or a supervisory review", not
 * technical risk.
 *
 * - `critical` — the 19 anchor obligations above.
 * - `medium` — requirements that may not apply at all: everything tagged
 *   `Cat 1-2` (proportionality) and the RTS operational detail.
 * - `low` — Art. 45 information sharing. DORA makes it voluntary
 *   ("may exchange"), so rating it higher would misstate the regulation.
 * - `high` — every other requirement that applies unconditionally.
 */
export function severityOf(row: DoraRequirementRow, module: DoraModule): DoraSeverity {
  if (DORA_CRITICAL_ANCHORS.has(row.id)) return 'critical';
  if (articleOf(row) === 45) return 'low';
  if (scopeTagOf(row) === 'Cat 1-2') return 'medium';
  if (row.id.startsWith('frk_rq_dora_rts_')) return 'medium';
  void module;
  return 'high';
}

/**
 * Sort key inside a module: article, then paragraph, then sub-point, so a
 * cluster reads in regulatory order rather than in id order.
 *
 * Without this the editor-added rows (`frk_rq_69d8…`) sort ahead of the seed
 * rows (`frk_rq_dora_…`) purely on their cuid, and the first thing a reader
 * sees under "Governance and Management Body" is the secondary generation
 * rather than Art. 5(2) itself. Rows with no article (RTS, ITS, governance)
 * sort after the articles, keeping their relative order.
 */
export function regulatorySortKey(row: DoraRequirementRow): number[] {
  const identifier = row.identifier ?? '';
  const article = articleOf(row);
  if (article === null) return [9999];

  const parts = [...identifier.matchAll(/\((\d+|[a-z])\)/g)].map((m) => {
    const value = m[1];
    return /^\d+$/.test(value) ? Number(value) : value.charCodeAt(0) - 96 + 100;
  });
  return [article, ...parts];
}

function compareSortKeys(a: number[], b: number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const diff = (a[i] ?? -1) - (b[i] ?? -1);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Full metadata for one row, or null when the row cannot be placed.
 * `sortOrder` is module index * 1000 plus the position within the module.
 */
export function deriveDoraMetadata(
  row: DoraRequirementRow,
  positionInModule: number,
  scopeTag: string | null,
): DoraMetadata | null {
  const module = moduleOf(row);
  if (module === null) return null;

  const moduleIndex = DORA_MODULES.indexOf(module);
  const isArticleRow = /^DORA-Art\./.test(row.identifier ?? '');

  return {
    module,
    severity: severityOf(row, module),
    sortOrder: moduleIndex * 1000 + positionInModule,
    tags: scopeTag ? [scopeTag] : [],
    // Only the DORA articles get the application date. Each RTS and ITS has its
    // own entry-into-force date; those are left null rather than guessed.
    enforcementDate: isArticleRow ? DORA_APPLICATION_DATE : null,
  };
}

/**
 * Derive metadata for every DORA row that can be placed. Rows that cannot be
 * placed are absent from the result rather than guessed at.
 *
 * Scope tags come from the row's own name where it has one, and are otherwise
 * inferred from the tagged rows (see `inferScopeTags`). Rows that stay
 * untagged are left untagged on purpose; the UI shows them as unscoped.
 */
export function deriveAll(rows: DoraRequirementRow[]): Map<string, DoraMetadata> {
  const doraRows = rows.filter((r) => r.frameworkId === DORA_FRAMEWORK_ID);
  const inferred = inferScopeTags(doraRows);

  const byModule = new Map<DoraModule, DoraRequirementRow[]>();
  for (const row of doraRows) {
    const module = moduleOf(row);
    if (module === null) continue;
    if (!byModule.has(module)) byModule.set(module, []);
    byModule.get(module)!.push(row);
  }

  const out = new Map<string, DoraMetadata>();
  for (const [, moduleRows] of byModule) {
    const ordered = [...moduleRows].sort((a, b) => {
      const byRegulation = compareSortKeys(regulatorySortKey(a), regulatorySortKey(b));
      return byRegulation !== 0 ? byRegulation : a.id.localeCompare(b.id);
    });
    ordered.forEach((row, index) => {
      const scopeTag = scopeTagOf(row) ?? inferred.get(row.id) ?? null;
      const meta = deriveDoraMetadata(row, index + 1, scopeTag);
      if (meta) out.set(row.id, meta);
    });
  }
  return out;
}
