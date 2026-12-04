/**
 * Codegen: bake the derived DORA metadata into the committed seed JSON.
 *
 * Reads `primitives/FrameworkEditorRequirement.json`, adds `module`,
 * `severity`, `sortOrder`, `tags` and `enforcementDate` to every row of
 * `frk_dora_2022_2554`, and writes the file back. Rows of every other
 * framework are left byte-for-byte untouched.
 *
 * Idempotent: running it twice produces the same file.
 *
 * Usage:
 *   bun packages/db/prisma/seed/apply-dora-metadata.ts
 *   bun packages/db/prisma/seed/apply-dora-metadata.ts --check   # exit 1 if stale
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DORA_FRAMEWORK_ID,
  DORA_MODULES,
  deriveAll,
  type DoraRequirementRow,
} from './dora-metadata';

const FILE = join(__dirname, 'primitives', 'FrameworkEditorRequirement.json');

type Row = DoraRequirementRow & Record<string, unknown>;

function main() {
  const checkOnly = process.argv.includes('--check');
  const before = readFileSync(FILE, 'utf8');
  const rows = JSON.parse(before) as Row[];

  const derived = deriveAll(rows);
  let touched = 0;

  const next = rows.map((row) => {
    if (row.frameworkId !== DORA_FRAMEWORK_ID) return row;
    const meta = derived.get(row.id);
    if (!meta) throw new Error(`no derived metadata for ${row.id}`);
    touched += 1;

    // Rebuild the row so the metadata keys always land in the same place,
    // right after `identifier`, whether or not they were already present.
    const { module, sortOrder, enforcementDate, severity, tags, ...rest } = row;
    void module;
    void sortOrder;
    void enforcementDate;
    void severity;
    void tags;

    const { id, frameworkId, name, description, identifier, ...tail } = rest;
    return {
      id,
      frameworkId,
      name,
      description,
      ...(identifier !== undefined ? { identifier } : {}),
      module: meta.module,
      severity: meta.severity,
      sortOrder: meta.sortOrder,
      tags: meta.tags,
      ...(meta.enforcementDate !== null ? { enforcementDate: meta.enforcementDate } : {}),
      ...tail,
    };
  });

  const after = `${JSON.stringify(next, null, 2)}\n`;

  if (checkOnly) {
    if (after !== before) {
      console.error(
        'FrameworkEditorRequirement.json is stale. Run: bun packages/db/prisma/seed/apply-dora-metadata.ts',
      );
      process.exit(1);
    }
    console.log(`✓ seed JSON is current (${touched} DORA rows)`);
    return;
  }

  writeFileSync(FILE, after);

  const counts = new Map<string, number>();
  for (const meta of derived.values()) counts.set(meta.module, (counts.get(meta.module) ?? 0) + 1);
  console.log(`Updated ${touched} DORA requirements:`);
  for (const m of DORA_MODULES) console.log(`  ${String(counts.get(m) ?? 0).padStart(3)}  ${m}`);
}

main();
