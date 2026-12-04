import { Injectable, Logger } from '@nestjs/common';
import { db, AuditLogEntityType } from '@matproof/db';
import { computeRowHash } from '../audit/audit-hash';

interface AuditTrailQuery {
  organizationId: string;
  entityType?: string;
  entityId?: string;
  userId?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
}

@Injectable()
export class AuditTrailService {
  private readonly logger = new Logger(AuditTrailService.name);

  async query(params: AuditTrailQuery) {
    const {
      organizationId,
      entityType,
      entityId,
      userId,
      dateFrom,
      dateTo,
      page = 1,
      perPage = 50,
    } = params;

    const where: Record<string, unknown> = { organizationId };

    if (entityType) {
      if (Object.values(AuditLogEntityType).includes(entityType as AuditLogEntityType)) {
        where.entityType = entityType;
      }
    }
    if (entityId) where.entityId = entityId;
    if (userId) where.userId = userId;
    if (dateFrom || dateTo) {
      where.timestamp = {};
      if (dateFrom) (where.timestamp as Record<string, unknown>).gte = new Date(dateFrom);
      if (dateTo) (where.timestamp as Record<string, unknown>).lte = new Date(dateTo);
    }

    const [data, total] = await Promise.all([
      db.auditLog.findMany({
        where: where as any,
        include: {
          user: { select: { id: true, name: true, email: true, image: true } },
        },
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      db.auditLog.count({ where: where as any }),
    ]);

    return {
      data,
      total,
      page,
      perPage,
      pageCount: Math.ceil(total / perPage),
    };
  }

  async export(organizationId: string, format: 'json' | 'csv', dateFrom?: string, dateTo?: string) {
    const where: Record<string, unknown> = { organizationId };
    if (dateFrom || dateTo) {
      where.timestamp = {};
      if (dateFrom) (where.timestamp as Record<string, unknown>).gte = new Date(dateFrom);
      if (dateTo) (where.timestamp as Record<string, unknown>).lte = new Date(dateTo);
    }

    // Stream the full trail via seq-cursor batches — no silent truncation
    // (a capped export reads as "complete" when it isn't).
    const BATCH = 5000;
    const logs: any[] = [];
    let cursorSeq: bigint | undefined;
    for (;;) {
      const batch = await db.auditLog.findMany({
        where: where as any,
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { seq: 'desc' },
        take: BATCH,
        ...(cursorSeq !== undefined
          ? { cursor: { seq: cursorSeq }, skip: 1 }
          : {}),
      });
      logs.push(...batch);
      if (batch.length < BATCH) break;
      cursorSeq = batch[batch.length - 1].seq as bigint;
    }

    if (format === 'csv') {
      const header = 'timestamp,user_email,user_name,entity_type,entity_id,description\n';
      const rows = logs.map((log: any) =>
        [
          log.timestamp.toISOString(),
          log.user?.email || '',
          log.user?.name || '',
          log.entityType || '',
          log.entityId || '',
          `"${(log.description || '').replace(/"/g, '""')}"`,
        ].join(','),
      );
      return header + rows.join('\n');
    }

    return logs;
  }

  /**
   * Walk the per-organization hash chain in seq order and recompute each
   * rowHash. Returns ok=false at the first tampered, missing-link, or
   * unhashed row — the check an external auditor runs to trust the trail.
   */
  async verifyChain(organizationId: string) {
    const BATCH = 5000;
    let cursorSeq: bigint | undefined;
    let expectedPrev: string | null = null;
    let verified = 0;

    for (;;) {
      const batch = await db.auditLog.findMany({
        where: { organizationId },
        orderBy: { seq: 'asc' },
        take: BATCH,
        ...(cursorSeq !== undefined ? { cursor: { seq: cursorSeq }, skip: 1 } : {}),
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
          prevHash: true,
          rowHash: true,
        },
      });
      if (batch.length === 0) break;

      for (const row of batch) {
        if (row.rowHash === null) {
          return {
            ok: false,
            verified,
            brokenAtSeq: row.seq.toString(),
            reason: 'unhashed row (needs backfill)',
          };
        }
        if ((row.prevHash ?? null) !== expectedPrev) {
          return {
            ok: false,
            verified,
            brokenAtSeq: row.seq.toString(),
            reason: 'broken link (prevHash mismatch — deletion or reorder)',
          };
        }
        const recomputed = computeRowHash({
          seq: row.seq,
          id: row.id,
          organizationId: row.organizationId,
          userId: row.userId,
          memberId: row.memberId,
          timestamp: row.timestamp,
          entityType: row.entityType,
          entityId: row.entityId,
          data: row.data,
          prevHash: row.prevHash,
        });
        if (recomputed !== row.rowHash) {
          return {
            ok: false,
            verified,
            brokenAtSeq: row.seq.toString(),
            reason: 'tampered row (content does not match rowHash)',
          };
        }
        expectedPrev = row.rowHash;
        verified += 1;
      }

      if (batch.length < BATCH) break;
      cursorSeq = batch[batch.length - 1].seq as bigint;
    }

    return { ok: true, verified };
  }

  async getStats(organizationId: string) {
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [totalCount, recentCount, byEntityType] = await Promise.all([
      db.auditLog.count({ where: { organizationId } }),
      db.auditLog.count({
        where: { organizationId, timestamp: { gte: thirtyDaysAgo } },
      }),
      db.auditLog.groupBy({
        by: ['entityType'],
        where: { organizationId, timestamp: { gte: thirtyDaysAgo } },
        _count: { id: true },
      }),
    ]);

    return {
      totalEntries: totalCount,
      last30Days: recentCount,
      byEntityType: byEntityType.map((g: any) => ({
        entityType: g.entityType,
        count: g._count.id,
      })),
    };
  }
}
