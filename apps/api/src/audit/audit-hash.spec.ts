import { computeRowHash, type AuditChainRow } from './audit-hash';

const base: AuditChainRow = {
  seq: 1n,
  id: 'aud_1',
  organizationId: 'org_a',
  userId: 'usr_1',
  memberId: 'mem_1',
  timestamp: new Date('2026-06-01T00:00:00.000Z'),
  entityType: 'control',
  entityId: 'ctl_1',
  data: { action: 'updated', changes: { name: { previous: 'a', current: 'b' } } },
  prevHash: null,
};

describe('computeRowHash', () => {
  it('is deterministic', () => {
    expect(computeRowHash(base)).toBe(computeRowHash({ ...base }));
  });

  it('is independent of data key order', () => {
    const reordered = { ...base, data: { changes: { name: { current: 'b', previous: 'a' } }, action: 'updated' } };
    expect(computeRowHash(reordered)).toBe(computeRowHash(base));
  });

  it('changes when any field changes (tamper-evident)', () => {
    const h = computeRowHash(base);
    expect(computeRowHash({ ...base, entityId: 'ctl_2' })).not.toBe(h);
    expect(computeRowHash({ ...base, data: { action: 'deleted' } })).not.toBe(h);
    expect(computeRowHash({ ...base, prevHash: 'abc' })).not.toBe(h);
    expect(computeRowHash({ ...base, seq: 2n })).not.toBe(h);
  });

  it('chains: each row links to the previous rowHash', () => {
    const h1 = computeRowHash(base);
    const row2: AuditChainRow = { ...base, seq: 2n, id: 'aud_2', prevHash: h1 };
    const h2 = computeRowHash(row2);
    // Tampering with row1 would change h1, breaking row2's expected prevHash link.
    const tamperedH1 = computeRowHash({ ...base, data: { action: 'hacked' } });
    expect(tamperedH1).not.toBe(h1);
    expect(row2.prevHash).toBe(h1);
    expect(h2).not.toBe(h1);
  });
});
