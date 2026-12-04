/**
 * One-off backfill: give every already-published Policy a baseline
 * PolicyVersion (v1) so the version-history panel is non-empty for existing
 * customers. Snapshots the policy's CURRENT content as version 1.
 *
 * Idempotent — safe to re-run against prod:
 *   - Only touches policies with `status = 'published'` and `deletedAt IS NULL`.
 *   - Skips any policy that already has at least one PolicyVersion row.
 *   - Creates exactly one v1 row per eligible policy and sets
 *     `currentVersion = 1` (never lowers an existing currentVersion).
 *
 * Usage:
 *   DATABASE_URL="<target-db-url>" bun packages/db/prisma/seed/backfill-policy-versions.ts
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { stripSslMode } from './db-url';

const rawUrl = process.env.DATABASE_URL;
if (!rawUrl) {
  console.error('DATABASE_URL is required');
  process.exit(1);
}
const isLocalhost = /localhost|127\.0\.0\.1|::1/.test(rawUrl);
const ssl = isLocalhost ? undefined : { rejectUnauthorized: false };
const url = ssl !== undefined ? stripSslMode(rawUrl) : rawUrl;
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url, ssl }) });

async function main() {
  console.log(
    'Backfill policy versions →',
    rawUrl!.replace(/:[^:@]+@/, ':***@').slice(0, 90),
  );

  const policies = await prisma.policy.findMany({
    where: { status: 'published', deletedAt: null },
    select: { id: true, name: true, content: true, currentVersion: true },
  });

  console.log(`  Found ${policies.length} published policies`);

  let created = 0;
  let skipped = 0;

  for (const policy of policies) {
    const existingCount = await prisma.policyVersion.count({
      where: { policyId: policy.id },
    });

    if (existingCount > 0) {
      skipped += 1;
      continue;
    }

    await prisma.$transaction([
      prisma.policyVersion.create({
        data: {
          policyId: policy.id,
          version: 1,
          content: policy.content as any,
          changelog: 'Backfilled from published content',
          publishedBy: null,
        },
      }),
      prisma.policy.update({
        where: { id: policy.id },
        data: {
          // Never lower an already-tracked version counter.
          currentVersion: policy.currentVersion > 1 ? policy.currentVersion : 1,
        },
      }),
    ]);

    created += 1;
    console.log(`  ✓ v1 backfilled: ${policy.name} (${policy.id})`);
  }

  console.log(`Done. Created ${created}, skipped ${skipped} (already versioned).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
