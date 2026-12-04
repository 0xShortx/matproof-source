/**
 * DORA-metadata-only seed runner.
 *
 * Sets `module`, `severity`, `sortOrder`, `tags` and `enforcementDate` on the
 * 183 requirements of `frk_dora_2022_2554` and NOTHING else. It does not touch
 * name, identifier or description, and it does not touch any other framework.
 * Safe to run against prod, and idempotent.
 *
 * Needed because the full `seed.ts` overwrites every platform framework, and
 * because `prisma db seed` does not run on deploy (see the Kamal seed gap:
 * the seed files are not copied into the production container, so this must be
 * run locally against the target DATABASE_URL).
 *
 * Usage:
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/seed-dora-metadata.ts
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/seed-dora-metadata.ts --dry-run
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';
import {
  DORA_FRAMEWORK_ID,
  DORA_MODULES,
  deriveAll,
  type DoraRequirementRow,
} from './dora-metadata';
import rq from './primitives/FrameworkEditorRequirement.json';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };

const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ssl }) });

const dryRun = process.argv.includes('--dry-run');

async function main() {
  console.log('DORA metadata seed →', rawUrl!.replace(/:[^:@]+@/, ':***@').slice(0, 90));
  if (dryRun) console.log('DRY RUN: no writes');

  // Derive from what the TARGET DATABASE holds, not only from the seed file.
  //
  // Production carries 86 DORA requirements that were never in the seed: an
  // older pillar-numbered generation from February 2026 plus rows added through
  // the framework editor. Every one of them has controls mapped to it, so they
  // are live. Clustering only the seed rows would leave those 86 in the "Other"
  // bucket at the bottom of the framework page, which is a worse view than the
  // flat list we are replacing.
  const existing = await prisma.frameworkEditorRequirement.findMany({
    where: { frameworkId: DORA_FRAMEWORK_ID },
    select: {
      id: true,
      frameworkId: true,
      name: true,
      identifier: true,
      module: true,
      severity: true,
      sortOrder: true,
    },
    orderBy: { id: 'asc' },
  });
  console.log(`Found ${existing.length} DORA requirements in the target database`);

  const derived = deriveAll(existing as unknown as DoraRequirementRow[]);
  console.log(`Derived metadata for ${derived.size} of them`);

  const seedIds = new Set(
    (rq as unknown as DoraRequirementRow[])
      .filter((r) => r.frameworkId === DORA_FRAMEWORK_ID)
      .map((r) => r.id),
  );
  const notInSeed = existing.filter((r) => !seedIds.has(r.id));
  const unplaceable = existing.filter((r) => !derived.has(r.id));

  if (notInSeed.length)
    console.warn(
      `  ! ${notInSeed.length} database rows are not in the seed file (clustered anyway): ${notInSeed
        .slice(0, 5)
        .map((r) => r.id)
        .join(', ')}`,
    );
  if (unplaceable.length)
    console.warn(
      `  ! ${unplaceable.length} rows could not be placed and are left untouched: ${unplaceable
        .slice(0, 5)
        .map((r) => r.id)
        .join(', ')}`,
    );

  let updated = 0;
  let unchanged = 0;

  for (const row of existing) {
    const meta = derived.get(row.id);
    if (!meta) continue;
    if (
      row.module === meta.module &&
      row.severity === meta.severity &&
      row.sortOrder === meta.sortOrder
    ) {
      unchanged += 1;
      continue;
    }
    if (!dryRun) {
      await prisma.frameworkEditorRequirement.update({
        where: { id: row.id },
        data: {
          module: meta.module,
          severity: meta.severity,
          sortOrder: meta.sortOrder,
          tags: meta.tags,
          enforcementDate: meta.enforcementDate
            ? new Date(meta.enforcementDate.replace(' ', 'T') + 'Z')
            : null,
        },
      });
    }
    updated += 1;
  }

  console.log(`${dryRun ? 'Would update' : 'Updated'} ${updated}, already current ${unchanged}`);

  const counts = new Map<string, number>();
  for (const meta of derived.values()) counts.set(meta.module, (counts.get(meta.module) ?? 0) + 1);
  for (const m of DORA_MODULES) console.log(`  ${String(counts.get(m) ?? 0).padStart(3)}  ${m}`);
  console.log('Done.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
