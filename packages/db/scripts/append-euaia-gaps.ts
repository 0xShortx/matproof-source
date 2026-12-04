/**
 * One-shot script to append the 39 EU AI Act gap requirements
 * (from docs/gaps/euaia-gaps.json) into FrameworkEditorRequirement.json
 * with consistent IDs matching the existing matproof pattern.
 *
 * Usage: bun packages/db/scripts/append-euaia-gaps.ts
 *
 * After running: re-validate with `bunx prisma format` and run `db:seed` on staging.
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../../..');
const GAPS_PATH = path.join(ROOT, 'docs/gaps/euaia-gaps.json');
const REQS_PATH = path.join(
  ROOT,
  'packages/db/prisma/seed/primitives/FrameworkEditorRequirement.json',
);

type Gap = {
  frameworkId: string;
  name: string;
  identifier: string;
  description: string;
  module: string;
  enforcementDate: string;
  severity: string;
  tags: string[];
};

type Requirement = Gap & {
  id: string;
  createdAt: string;
  updatedAt: string;
};

const TIMESTAMP = '2026-04-27 12:00:00.000';

/** Extract chapter number (Arabic) from a "Chapter V - GPAI Models" string. */
function moduleChapter(module: string): string | null {
  const m = /^Chapter\s+([IVX]+)/.exec(module);
  if (!m) return null;
  const roman = m[1];
  const map: Record<string, string> = {
    I: '1', II: '2', III: '3', IV: '4', V: '5',
    VI: '6', VII: '7', VIII: '8', IX: '9', X: '10', XI: '11', XII: '12',
  };
  return map[roman] ?? null;
}

/** Convert chapter number to lowercase roman for annex IDs. */
function arabicToRomanLower(n: number): string {
  const map = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii', 'xiii'];
  return map[n] ?? '';
}

/**
 * Parse identifier like "EUAIA-Art.51(1)", "EUAIA-Art.55(1)(a)", "EUAIA-Annex-XI"
 * and produce the ID-component string e.g. "art51_1", "art55_1a", "annex_xi".
 */
function identifierToIdComponent(identifier: string): string {
  const annex = /^EUAIA-Annex-([IVX]+)$/.exec(identifier);
  if (annex) {
    return `annex_${annex[1].toLowerCase()}`;
  }
  const art = /^EUAIA-Art\.(\d+)(?:\(([^)]+)\))?(?:\(([^)]+)\))?$/.exec(identifier);
  if (art) {
    const num = art[1];
    const para = art[2] ?? '1';
    const letter = art[3] ?? '';
    return `art${num}_${para}${letter}`;
  }
  throw new Error(`Cannot parse identifier: ${identifier}`);
}

async function main() {
  const gapsRaw = await fs.readFile(GAPS_PATH, 'utf-8');
  const gaps: Gap[] = JSON.parse(gapsRaw);

  const reqsRaw = await fs.readFile(REQS_PATH, 'utf-8');
  const reqs: Requirement[] = JSON.parse(reqsRaw);

  // Find max sequential per chapter and for annexes among existing entries
  // for this framework.
  const chapterMax: Record<string, number> = {};
  let annexMax = 0;
  for (const r of reqs) {
    if (r.frameworkId !== 'frk_euaia_2024_1689') continue;
    const annexMatch = /^frk_rq_euaia_annex_[ivx]+_(\d+)$/.exec(r.id);
    if (annexMatch) {
      annexMax = Math.max(annexMax, Number(annexMatch[1]));
      continue;
    }
    const chMatch = /^frk_rq_euaia_ch(\d+)_.*_(\d+)$/.exec(r.id);
    if (chMatch) {
      const ch = chMatch[1];
      const seq = Number(chMatch[2]);
      chapterMax[ch] = Math.max(chapterMax[ch] ?? 0, seq);
    }
  }

  const existingIds = new Set(reqs.map((r) => r.id));
  const existingIdentifiers = new Set(
    reqs.filter((r) => r.frameworkId === 'frk_euaia_2024_1689').map((r) => r.identifier),
  );

  const toAppend: Requirement[] = [];
  const skipped: string[] = [];

  for (const gap of gaps) {
    if (existingIdentifiers.has(gap.identifier)) {
      skipped.push(gap.identifier);
      continue;
    }

    let id: string;

    if (gap.identifier.startsWith('EUAIA-Annex-')) {
      annexMax += 1;
      const seq = String(annexMax).padStart(2, '0');
      const annexComp = identifierToIdComponent(gap.identifier); // e.g. annex_xi
      id = `frk_rq_euaia_${annexComp}_${seq}`;
    } else {
      const ch = moduleChapter(gap.module);
      if (!ch) {
        throw new Error(`Cannot derive chapter from module "${gap.module}" for ${gap.identifier}`);
      }
      chapterMax[ch] = (chapterMax[ch] ?? 0) + 1;
      const seq = String(chapterMax[ch]).padStart(2, '0');
      const artComp = identifierToIdComponent(gap.identifier);
      id = `frk_rq_euaia_ch${ch}_${artComp}_${seq}`;
    }

    if (existingIds.has(id)) {
      throw new Error(`Generated id ${id} collides with existing id`);
    }
    existingIds.add(id);

    // Normalize enforcementDate to the matproof seed format ("YYYY-MM-DD HH:mm:ss.SSS")
    const enforcement = new Date(gap.enforcementDate)
      .toISOString()
      .replace('T', ' ')
      .replace('Z', '');

    toAppend.push({
      id,
      frameworkId: gap.frameworkId,
      name: gap.name,
      description: gap.description,
      identifier: gap.identifier,
      createdAt: TIMESTAMP,
      updatedAt: TIMESTAMP,
      module: gap.module,
      severity: gap.severity,
      tags: gap.tags,
      enforcementDate: enforcement,
    });
  }

  console.log(`Skipped (already present): ${skipped.length}`);
  if (skipped.length > 0) console.log(`  ${skipped.join(', ')}`);
  console.log(`Appending: ${toAppend.length}`);
  for (const r of toAppend) {
    console.log(`  ${r.id} ← ${r.identifier}`);
  }

  const merged = [...reqs, ...toAppend];

  // Pretty-print to match existing JSON style: 2-space indent, no trailing newline.
  const out = JSON.stringify(merged, null, 2);
  await fs.writeFile(REQS_PATH, out + '\n', 'utf-8');

  console.log(`\nWrote ${merged.length} total entries to ${REQS_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
