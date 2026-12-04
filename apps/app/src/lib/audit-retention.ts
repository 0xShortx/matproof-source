import type { Prisma } from '@prisma/client';

/**
 * App-side copy of apps/api/src/audit/audit-retention.ts — keep the two in
 * sync. apps/app cannot import apps/api, and must not pull runtime code
 * through the @matproof/db barrel (see apps/app/prisma/client.ts).
 *
 * AuditLog.organization is onDelete: Restrict, so an organization with any
 * audit rows cannot be deleted until its chain is archived into
 * RetainedAuditLog (no org FK) and the live rows are purged.
 *
 * Call inside the same transaction as `organization.delete()`.
 */
export async function archiveAndPurgeAuditLogs(
  tx: Prisma.TransactionClient,
  organizationId: string,
  opts: { archive: boolean; organizationName?: string | null },
): Promise<{ archived: number; purged: number }> {
  let archived = 0;

  if (opts.archive) {
    const BATCH = 5000;
    let cursorSeq: bigint | undefined;
    for (;;) {
      const rows = await tx.auditLog.findMany({
        where: { organizationId },
        orderBy: { seq: 'asc' },
        take: BATCH,
        cursor: cursorSeq !== undefined ? { seq: cursorSeq } : undefined,
        skip: cursorSeq !== undefined ? 1 : undefined,
      });
      if (rows.length === 0) break;
      await tx.retainedAuditLog.createMany({
        data: rows.map((r) => ({
          originalId: r.id,
          organizationId: r.organizationId,
          organizationName: opts.organizationName ?? null,
          seq: r.seq,
          timestamp: r.timestamp,
          userId: r.userId,
          memberId: r.memberId,
          entityType: r.entityType,
          entityId: r.entityId,
          description: r.description,
          data: r.data as Prisma.InputJsonValue,
          prevHash: r.prevHash,
          rowHash: r.rowHash,
        })),
      });
      archived += rows.length;
      if (rows.length < BATCH) break;
      cursorSeq = rows[rows.length - 1].seq;
    }
  }

  const { count: purged } = await tx.auditLog.deleteMany({
    where: { organizationId },
  });
  return { archived, purged };
}
