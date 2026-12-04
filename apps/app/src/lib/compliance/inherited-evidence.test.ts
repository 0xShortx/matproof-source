import { describe, expect, it, vi } from 'vitest';
import { getInheritedEvidence, type IncomingCrosswalk } from './inherited-evidence';

const ISO_FW = { id: 'frk_iso', name: 'ISO 27001' };
const OTHER_FW = { id: 'frk_other', name: 'NIST CSF' };

function crosswalk(
  id: string,
  inheritance: string,
  framework = ISO_FW,
  sourceId = 'frk_rq_iso_a77',
): IncomingCrosswalk {
  return {
    id,
    evidenceInheritance: inheritance,
    sourceRequirement: { id: sourceId, name: 'A.7.7 Physical Controls', identifier: 'A.7.7', framework },
  };
}

function makeDb(
  maps: { id: string; requirementId: string; frameworkInstanceId: string }[],
  links: { requirementMapId: string | null }[],
) {
  return {
    requirementMap: { findMany: vi.fn().mockResolvedValue(maps) },
    evidenceLink: { findMany: vi.fn().mockResolvedValue(links) },
  };
}

const INSTANCES = { [ISO_FW.id]: 'frm_iso_instance' };

describe('getInheritedEvidence', () => {
  it('returns evidence reached through a full crosswalk', async () => {
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [{ requirementMapId: 'req_1' }, { requirementMapId: 'req_1' }],
    );

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'full')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    expect(result).toHaveLength(1);
    expect(result[0].inheritance).toBe('full');
    expect(result[0].evidenceLinks).toHaveLength(2);
  });

  it('never surfaces evidence for a "none" crosswalk, and does not even query', async () => {
    // The curator recorded that evidence does not transfer here. If this ever
    // regresses, the inheritance badge becomes decorative.
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [{ requirementMapId: 'req_1' }],
    );

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'none')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    expect(result).toEqual([]);
    expect(db.requirementMap.findMany).not.toHaveBeenCalled();
    expect(db.evidenceLink.findMany).not.toHaveBeenCalled();
  });

  it('keeps partial crosswalks, which are the common case', async () => {
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [{ requirementMapId: 'req_1' }],
    );

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'partial')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    expect(result).toHaveLength(1);
    expect(result[0].inheritance).toBe('partial');
  });

  it('skips crosswalks whose source framework the org has not enabled', async () => {
    const db = makeDb([], []);

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'full', OTHER_FW)],
      frameworkInstanceByFrameworkId: INSTANCES, // no entry for OTHER_FW
    });

    expect(result).toEqual([]);
    expect(db.requirementMap.findMany).not.toHaveBeenCalled();
  });

  it('scopes the requirement-map query to non-archived maps', async () => {
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [{ requirementMapId: 'req_1' }],
    );

    await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'full')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    const where = (db.requirementMap.findMany.mock.calls[0][0] as { where: Record<string, unknown> })
      .where;
    expect(where.archivedAt).toBeNull();
  });

  it('scopes the evidence query to the organization', async () => {
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [{ requirementMapId: 'req_1' }],
    );

    await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_expected',
      incomingCrosswalks: [crosswalk('cw_1', 'full')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    const where = (db.evidenceLink.findMany.mock.calls[0][0] as { where: Record<string, unknown> })
      .where;
    expect(where.organizationId).toBe('org_expected');
  });

  it('omits a crosswalk that resolves to no evidence rather than returning an empty group', async () => {
    const db = makeDb(
      [{ id: 'req_1', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' }],
      [],
    );

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [crosswalk('cw_1', 'full')],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    expect(result).toEqual([]);
  });

  it('does not attribute one source requirement\'s evidence to another', async () => {
    const db = makeDb(
      [
        { id: 'req_a', requirementId: 'frk_rq_iso_a77', frameworkInstanceId: 'frm_iso_instance' },
        { id: 'req_b', requirementId: 'frk_rq_iso_a81', frameworkInstanceId: 'frm_iso_instance' },
      ],
      [{ requirementMapId: 'req_b' }],
    );

    const result = await getInheritedEvidence({
      db: db as never,
      organizationId: 'org_1',
      incomingCrosswalks: [
        crosswalk('cw_a', 'full', ISO_FW, 'frk_rq_iso_a77'),
        crosswalk('cw_b', 'full', ISO_FW, 'frk_rq_iso_a81'),
      ],
      frameworkInstanceByFrameworkId: INSTANCES,
    });

    expect(result).toHaveLength(1);
    expect(result[0].crosswalkId).toBe('cw_b');
  });
});
