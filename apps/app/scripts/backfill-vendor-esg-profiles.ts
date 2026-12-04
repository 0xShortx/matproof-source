/**
 * One-off backfill: create VendorEsgProfile rows for existing vendors that
 * pre-date the auto-create-on-vendor-creation change (this PR, 2026-05-28).
 *
 * Without a profile row, the daily sanctions cron can't write screening
 * results and the new vendor list column shows "Not screened" forever.
 * This script creates a minimal profile per vendor; the next nightly cron
 * (01:00 UTC) screens them subject to the active-org + staleness filters
 * shipped in PR #199.
 *
 * Idempotent — uses upsert + skipDuplicates to make re-runs safe.
 *
 * Run (dry-run first):
 *   bun run apps/app/scripts/backfill-vendor-esg-profiles.ts --dry-run
 *
 *   ... same without --dry-run to actually backfill.
 */

import { db } from '@db/server';

const DRY_RUN = process.argv.includes('--dry-run');

async function main() {
  console.log(`[backfill-vendor-esg-profiles] start (dry-run=${DRY_RUN})`);

  // Find vendors that have no ESG profile yet
  const orphans = await db.vendor.findMany({
    where: { esgProfile: null },
    select: { id: true, name: true, organizationId: true },
  });

  console.log(`  found ${orphans.length} vendors without an ESG profile`);

  if (orphans.length === 0) {
    console.log('  nothing to do');
    return;
  }

  if (DRY_RUN) {
    console.log('  --- sample (first 10) ---');
    for (const v of orphans.slice(0, 10)) {
      console.log(`    ${v.id}  ${v.name}  (org ${v.organizationId})`);
    }
    console.log('  dry-run — exiting without writes');
    return;
  }

  const result = await db.vendorEsgProfile.createMany({
    data: orphans.map((v) => ({ vendorId: v.id })),
    skipDuplicates: true,
  });

  console.log(`  created ${result.count} VendorEsgProfile rows`);
  console.log(
    '  → next 01:00 UTC sanctions cron will screen them subject to active-org + staleness filters',
  );
}

main()
  .catch((err) => {
    console.error('[backfill-vendor-esg-profiles] failed:', err);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
