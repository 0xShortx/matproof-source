import { archiveAndPurgeAuditLogs } from './audit-retention';

function makeTx() {
  return {
    auditLog: {
      findMany: jest.fn(),
      deleteMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    retainedAuditLog: { createMany: jest.fn().mockResolvedValue({ count: 2 }) },
  };
}

const rows = [
  { id: 'aud_1', organizationId: 'org_a', seq: 1n, timestamp: new Date(), userId: 'u1', memberId: null, entityType: 'control', entityId: 'c1', description: 'd', data: {}, prevHash: null, rowHash: 'h1' },
  { id: 'aud_2', organizationId: 'org_a', seq: 2n, timestamp: new Date(), userId: 'u1', memberId: null, entityType: 'control', entityId: 'c2', description: 'd', data: {}, prevHash: 'h1', rowHash: 'h2' },
];

describe('archiveAndPurgeAuditLogs', () => {
  it('archives then purges when archive=true', async () => {
    const tx = makeTx();
    tx.auditLog.findMany.mockResolvedValueOnce(rows).mockResolvedValueOnce([]);
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', {
      archive: true,
      organizationName: 'Acme',
    });
    expect(tx.retainedAuditLog.createMany).toHaveBeenCalledTimes(1);
    expect(tx.retainedAuditLog.createMany.mock.calls[0][0].data[0]).toMatchObject({
      originalId: 'aud_1',
      organizationName: 'Acme',
      rowHash: 'h1',
    });
    expect(tx.auditLog.deleteMany).toHaveBeenCalledWith({ where: { organizationId: 'org_a' } });
    expect(res).toEqual({ archived: 2, purged: 2 });
  });

  it('purges WITHOUT archiving when archive=false (GDPR erasure)', async () => {
    const tx = makeTx();
    const res = await archiveAndPurgeAuditLogs(tx as never, 'org_a', { archive: false });
    expect(tx.auditLog.findMany).not.toHaveBeenCalled();
    expect(tx.retainedAuditLog.createMany).not.toHaveBeenCalled();
    expect(tx.auditLog.deleteMany).toHaveBeenCalled();
    expect(res.archived).toBe(0);
  });
});
