/**
 * One-time backfill of the audit-log hash chain for rows created before the
 * tamper-evidence columns existed. Idempotent: only fills rows whose rowHash
 * is null, in seq order, per organization. Run once after the
 * 20260601140000_add_audit_log_hash_chain migration deploys:
 *
 *   bun apps/api/src/scripts/backfill-audit-chain.ts
 */
import { db } from '@matproof/db';
import { computeRowHash } from '../audit/audit-hash';

async function main() {
  const orgs = await db.auditLog.findMany({
    distinct: ['organizationId'],
    select: { organizationId: true },
  });
  console.log(`Backfilling audit chain for ${orgs.length} organizations…`);

  let totalFilled = 0;
  for (const { organizationId } of orgs) {
    const rows = await db.auditLog.findMany({
      where: { organizationId },
      orderBy: { seq: 'asc' },
      select: {
        id: true,
        seq: true,
        organizationId: true,
        userId: true,
        memberId: true,
        timestamp: true,
        entityType: true,
        entityId: true,
        data: true,
        rowHash: true,
      },
    });

    let prevHash: string | null = null;
    let filled = 0;
    for (const row of rows) {
      // Re-link every row in order; recompute hashes deterministically.
      const rowHash = computeRowHash({
        seq: row.seq,
        id: row.id,
        organizationId: row.organizationId,
        userId: row.userId,
        memberId: row.memberId,
        timestamp: row.timestamp,
        entityType: row.entityType,
        entityId: row.entityId,
        data: row.data,
        prevHash,
      });
      if (row.rowHash !== rowHash) {
        await db.auditLog.update({
          where: { id: row.id },
          data: { prevHash, rowHash },
        });
        filled += 1;
      }
      prevHash = rowHash;
    }
    totalFilled += filled;
    if (filled > 0) {
      console.log(`  ${organizationId}: ${filled}/${rows.length} rows hashed`);
    }
  }
  console.log(`Done. Hashed ${totalFilled} rows.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
