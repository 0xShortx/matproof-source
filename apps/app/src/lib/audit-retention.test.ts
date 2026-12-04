import { describe, expect, it, vi } from 'vitest';
import { archiveAndPurgeAuditLogs } from './audit-retention';

function makeTx() {
  return {
    auditLog: {
      findMany: vi.fn(),
      deleteMany: vi.fn().mockResolvedValue({ count: 2 }),
    },
    retainedAuditLog: { createMany: vi.fn().mockResolvedValue({ count: 2 }) },
  };
}

const row = (n: number) => ({
  id: `aud_${n}`,
  organizationId: 'org_a',
  seq: BigInt(n),
  timestamp: new Date(),
  userId: 'u1',
  memberId: null,
  entityType: 'control',
  entityId: `c${n}`,
  description: 'd',
  data: {},
  prevHash: n > 1 ? `h${n - 1}` : null,
  rowHash: `h${n}`,
});

describe('archiveAndPurgeAuditLogs (app copy)', () => {
  it('archives the chain, then purges the live rows', async () => {
    const tx = makeTx();
    tx.auditLog.findMany.mockResolvedValueOnce([row(1), row(2)]);
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', {
      archive: true,
      organizationName: 'Acme',
    });
    expect(tx.retainedAuditLog.createMany.mock.calls[0][0].data[0]).toMatchObject({
      originalId: 'aud_1',
      organizationName: 'Acme',
      rowHash: 'h1',
    });
    expect(tx.auditLog.deleteMany).toHaveBeenCalledWith({ where: { organizationId: 'org_a' } });
    // purge must come after the archive write
    expect(tx.auditLog.deleteMany.mock.invocationCallOrder[0]).toBeGreaterThan(
      tx.retainedAuditLog.createMany.mock.invocationCallOrder[0],
    );
    expect(res).toEqual({ archived: 2, purged: 2 });
  });

  it('pages through large chains with a seq cursor', async () => {
    const tx = makeTx();
    const first = Array.from({ length: 5000 }, (_, i) => row(i + 1));
    tx.auditLog.findMany.mockResolvedValueOnce(first).mockResolvedValueOnce([row(5001)]);
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', { archive: true });
    expect(tx.auditLog.findMany).toHaveBeenCalledTimes(2);
    expect(tx.auditLog.findMany.mock.calls[1][0]).toMatchObject({ cursor: { seq: BigInt(5000) }, skip: 1 });
    expect(res.archived).toBe(5001);
  });

  it('still purges when the org has no audit rows', async () => {
    const tx = makeTx();
    tx.auditLog.findMany.mockResolvedValueOnce([]);
    tx.auditLog.deleteMany.mockResolvedValueOnce({ count: 0 });
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', { archive: true });
    expect(tx.retainedAuditLog.createMany).not.toHaveBeenCalled();
    expect(res).toEqual({ archived: 0, purged: 0 });
  });

  it('drops without archiving when archive=false (GDPR erasure)', async () => {
    const tx = makeTx();
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', { archive: false });
    expect(tx.auditLog.findMany).not.toHaveBeenCalled();
    expect(tx.retainedAuditLog.createMany).not.toHaveBeenCalled();
    expect(res.archived).toBe(0);
  });
});
