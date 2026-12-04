import { createHash } from 'node:crypto';

/**
 * Canonical per-row hash for the audit-log tamper-evidence chain.
 * Shared by the write path (interceptor), the verify endpoint, and the
 * backfill script so all three produce identical hashes.
 */
export interface AuditChainRow {
  seq: bigint;
  id: string;
  organizationId: string;
  userId: string;
  memberId: string | null;
  timestamp: Date;
  entityType: string | null;
  entityId: string | null;
  data: unknown;
  prevHash: string | null;
}

function stableStringify(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(norm);
    return Object.keys(v as Record<string, unknown>)
      .sort()
      .reduce<Record<string, unknown>>((acc, k) => {
        acc[k] = norm((v as Record<string, unknown>)[k]);
        return acc;
      }, {});
  };
  return JSON.stringify(norm(value));
}

export function computeRowHash(row: AuditChainRow): string {
  const canonical = stableStringify({
    seq: row.seq.toString(),
    id: row.id,
    organizationId: row.organizationId,
    userId: row.userId,
    memberId: row.memberId ?? null,
    timestamp: row.timestamp.toISOString(),
    entityType: row.entityType ?? null,
    entityId: row.entityId ?? null,
    data: row.data ?? null,
    prevHash: row.prevHash ?? null,
  });
  return createHash('sha256').update(canonical).digest('hex');
}

/** Advisory-lock namespace for serialising audit-chain writes per org ('AUDT'). */
export const AUDIT_CHAIN_LOCK_NS = 0x41554454;
