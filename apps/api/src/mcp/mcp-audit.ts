import { db } from '@db';
import type { AuditLogEntityType } from '@matproof/db';
import { AUDIT_CHAIN_LOCK_NS, computeRowHash } from '../audit/audit-hash';

/**
 * Emit a single audit-log row for an MCP write, appended to the per-organization
 * tamper-evidence hash chain.
 *
 * MCP tool handlers run inside the SDK, so they bypass the NestJS
 * `AuditLogInterceptor` that REST mutations get for free. This helper is a
 * faithful copy of that interceptor's `persist()` (audit-log.interceptor.ts):
 * it takes the per-org advisory lock, reads the previous row's `rowHash`,
 * inserts with `prevHash`, then patches `rowHash` — all in one transaction — so
 * concurrent writes can never fork the chain. Using a bare `db.auditLog.create`
 * instead would break the chain and fail a later `verify` pass.
 */
export interface McpAuditParams {
  organizationId: string;
  /** Actor user id. Non-null: AuditLog.userId is a required FK. */
  userId: string;
  memberId?: string | null;
  entityType: AuditLogEntityType | null;
  entityId: string | null;
  description: string;
  /** Arbitrary structured detail; `source: 'mcp'` is added automatically. */
  data: Record<string, unknown>;
}

export async function emitMcpAudit(params: McpAuditParams): Promise<void> {
  const auditData: Record<string, unknown> = { ...params.data, source: 'mcp' };

  await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${AUDIT_CHAIN_LOCK_NS}, hashtext(${params.organizationId}))`;

    const prev = await tx.auditLog.findFirst({
      where: { organizationId: params.organizationId },
      orderBy: { seq: 'desc' },
      select: { rowHash: true },
    });
    const prevHash = prev?.rowHash ?? null;

    const created = await tx.auditLog.create({
      data: {
        organizationId: params.organizationId,
        userId: params.userId,
        memberId: params.memberId ?? null,
        entityType: params.entityType,
        entityId: params.entityId,
        description: params.description,
        data: auditData as object,
        prevHash,
      },
      select: {
        id: true,
        seq: true,
        timestamp: true,
        memberId: true,
        entityType: true,
        entityId: true,
      },
    });

    const rowHash = computeRowHash({
      seq: created.seq,
      id: created.id,
      organizationId: params.organizationId,
      userId: params.userId,
      memberId: created.memberId,
      timestamp: created.timestamp,
      entityType: created.entityType,
      entityId: created.entityId,
      data: auditData,
      prevHash,
    });

    await tx.auditLog.update({ where: { id: created.id }, data: { rowHash } });
  });
}
