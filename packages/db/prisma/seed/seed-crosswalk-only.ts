/**
 * Crosswalk-only seed runner: upserts the ISO 27001 Annex A → Grundschutz++
 * `RequirementCrosswalk` rows, and NOTHING else.
 *
 * Usage:
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/seed-crosswalk-only.ts
 *
 * Run `seed-gspp-only.ts` first — every target requirement must already exist.
 *
 * WHY A SCRIPT AND NOT A MIGRATION. The seven curated ISO 42001 ↔ EU AI Act
 * crosswalks ship inside `20260522170000_add_requirement_crosswalk`, guarded
 * with `WHERE EXISTS` so a missing requirement skips cleanly. That pattern
 * cannot work here: Grundschutz++ requirements land via `seed-gspp-only.ts`,
 * which is a manual step run *after* deploy, so a migration would execute
 * against a database where none of the 341 targets exist yet and the guard
 * would silently skip every row. Same reason the guard is inverted below —
 * a missing requirement is a loud failure here, not a skip, because a
 * silently dropped crosswalk is a silently wrong coverage number.
 *
 * The rows themselves are generated from the vendored BSI mapping by
 * `oscal/transform-crosswalk.ts`.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';
import { frameworkEditorModelSchemas as M } from './frameworkEditorSchemas';
import cw from './primitives/RequirementCrosswalk.json';

const CROSSWALK_PREFIX = 'cwlk_iso27001_to_gspp_';
const GSPP_REQUIREMENT_PREFIX = 'frk_rq_gspp_';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}

const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
// See seed-gspp-only.ts: the sibling seeders' regex strip corrupts the database
// name when sslmode is the first query param, which is the shape Neon hands out.
const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ssl }) });

const parse = (key: string, row: unknown) =>
  (M as Record<string, { parse: (r: unknown) => any }>)[key].parse(row);

async function main() {
  console.log('ISO 27001 → Grundschutz++ crosswalk seed →', rawUrl!.replace(/:[^:@]+@/, ':***@').slice(0, 90));

  const rows = (cw as any[])
    .filter((r) => String(r.id).startsWith(CROSSWALK_PREFIX))
    .map((r) => parse('RequirementCrosswalk', r));

  if (rows.length === 0) {
    throw new Error(
      `no ${CROSSWALK_PREFIX}* rows in primitives — run oscal/transform-crosswalk.ts first`,
    );
  }

  // Both ends are FK-constrained, so a missing requirement would fail the
  // insert anyway — but it would fail mid-write with a Prisma error naming one
  // id. Check the whole set first and report all of them at once.
  const referenced = new Set<string>();
  for (const row of rows) {
    referenced.add(row.sourceRequirementId);
    referenced.add(row.targetRequirementId);
  }
  const present = await prisma.frameworkEditorRequirement.findMany({
    where: { id: { in: [...referenced] } },
    select: { id: true },
  });
  const presentIds = new Set(present.map((r) => r.id));
  const missing = [...referenced].filter((id) => !presentIds.has(id));
  if (missing.length > 0) {
    throw new Error(
      `${missing.length} of ${referenced.size} referenced requirement(s) are not in this database: ` +
        `${missing.slice(0, 10).join(', ')}. ` +
        `Grundschutz++ targets (${GSPP_REQUIREMENT_PREFIX}*) come from seed-gspp-only.ts; ` +
        `ISO 27001 sources come from the full seed.ts.`,
    );
  }

  // Delete-then-insert, not upsert. The generated set shrinks as well as grows
  // — BSI withdrew 22 mapping targets between the crosswalk's date and the
  // catalog's — and an upsert-only pass would leave a withdrawn mapping in the
  // database claiming coverage BSI no longer asserts.
  //
  // In one transaction so the framework is never briefly visible with a partial
  // crosswalk: a half-written set is not a smaller truth, it is a wrong
  // coverage percentage rendered to a customer. 342 statements is well inside
  // the 60s transaction timeout configured in packages/db/src/client.ts.
  const [deleted] = await prisma.$transaction([
    prisma.requirementCrosswalk.deleteMany({ where: { id: { startsWith: CROSSWALK_PREFIX } } }),
    prisma.requirementCrosswalk.createMany({ data: rows }),
  ]);

  console.log(`  ✓ ${deleted.count} existing row(s) replaced`);
  console.log(`  ✓ ${rows.length} crosswalk rows`);

  const tally = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.evidenceInheritance] = (acc[r.evidenceInheritance] ?? 0) + 1;
    return acc;
  }, {});
  // Per row, not per Grundschutz++ requirement — one requirement can be fed by
  // several ISO controls, so this does not match the transform's per-requirement
  // split (26 / 241 / 10) and is not supposed to.
  console.log(
    `  ✓ rows by inheritance: ${tally.full ?? 0} full, ${tally.partial ?? 0} partial, ` +
      `${tally.none ?? 0} none`,
  );
  console.log('Done.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
