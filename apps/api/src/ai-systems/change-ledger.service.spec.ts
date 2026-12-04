import { NotFoundException } from '@nestjs/common';

// Mock the Prisma client. Only stub the entry points the service uses.
// The real enums are re-exported verbatim so verdict comparisons stay honest.
jest.mock('@matproof/db', () => ({
  AiModificationVerdict: {
    none: 'none',
    minor: 'minor',
    substantial: 'substantial',
    needs_review: 'needs_review',
  },
  AnnexIvStatus: {
    draft: 'draft',
    in_review: 'in_review',
    complete: 'complete',
    needs_update: 'needs_update',
    archived: 'archived',
  },
  db: {
    aiSystemChangeLog: {
      create: jest.fn(),
      findMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    annexIvDocument: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { db, AiModificationVerdict, AnnexIvStatus } from '@matproof/db';
import { ChangeLedgerService } from './change-ledger.service';

const ORG = 'org_aaa';
const AI_SYSTEM_ID = 'ais_test';

function systemFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: AI_SYSTEM_ID,
    organizationId: ORG,
    name: 'Hiring Screener',
    purpose: 'Ranks candidates for recruiter review.',
    riskCategory: 'high_risk',
    annexIiiCategory: 'employment_workers',
    provider: 'Acme AI',
    providerType: 'in_house',
    version: '2.1.0',
    humanOversightType: 'human_in_the_loop',
    isGpaiModel: false,
    gpaiHasSystemicRisk: false,
    gpaiEstimatedFlops: null,
    gpaiTrainingDataSummary: null,
    ...overrides,
  };
}

describe('ChangeLedgerService', () => {
  let service: ChangeLedgerService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ChangeLedgerService();
    (db.aiSystemChangeLog.create as jest.Mock).mockResolvedValue({ id: 'aicl_1' });
    (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(null);
  });

  describe('snapshotFromAiSystem', () => {
    it('returns null for a missing system', () => {
      expect(service.snapshotFromAiSystem(null)).toBeNull();
    });

    it('projects only compliance-relevant fields', () => {
      const snapshot = service.snapshotFromAiSystem(
        systemFixture({ name: 'ignored', description: 'ignored' }),
      );
      expect(snapshot).not.toBeNull();
      expect(snapshot).not.toHaveProperty('name');
      expect(snapshot).not.toHaveProperty('description');
      expect(snapshot?.riskCategory).toBe('high_risk');
      expect(snapshot?.humanOversightType).toBe('human_in_the_loop');
    });

    it('normalises absent fields to null rather than undefined', () => {
      // undefined would mean "not observed" to the diff engine and silently
      // exclude the field from comparison.
      const snapshot = service.snapshotFromAiSystem({ id: AI_SYSTEM_ID });
      expect(snapshot?.purpose).toBeNull();
      expect(snapshot?.riskCategory).toBeNull();
    });
  });

  describe('record', () => {
    it('writes an entry with the engine verdict and rationale', async () => {
      const before = service.snapshotFromAiSystem(systemFixture());
      const after = service.snapshotFromAiSystem(
        systemFixture({ humanOversightType: 'none' }),
      );

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before,
        after,
        changedById: 'mem_1',
      });

      expect(db.aiSystemChangeLog.create).toHaveBeenCalledTimes(1);
      const { data } = (db.aiSystemChangeLog.create as jest.Mock).mock.calls[0][0];
      expect(data.verdict).toBe(AiModificationVerdict.substantial);
      expect(data.triggeredBy).toContain('human_oversight');
      expect(data.changedFields).toEqual(['humanOversightType']);
      expect(data.changedById).toBe('mem_1');
      expect(data.rationale).toMatch(/Art\. 14/);
    });

    it('records a creation entry with a null before-snapshot', async () => {
      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'created',
        before: null,
        after: service.snapshotFromAiSystem(systemFixture()),
      });

      const { data } = (db.aiSystemChangeLog.create as jest.Mock).mock.calls[0][0];
      expect(data.verdict).toBe(AiModificationVerdict.none);
      expect(data.changeType).toBe('created');
    });

    it('attributes system-driven changes to no member', async () => {
      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'connector_sync',
        before: null,
        after: service.snapshotFromAiSystem(systemFixture()),
      });

      const { data } = (db.aiSystemChangeLog.create as jest.Mock).mock.calls[0][0];
      expect(data.changedById).toBeNull();
    });

    it('skips no-op updates so the trail stays reviewable', async () => {
      const snapshot = service.snapshotFromAiSystem(systemFixture());
      const result = await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before: snapshot,
        after: snapshot,
      });

      expect(result).toBeNull();
      expect(db.aiSystemChangeLog.create).not.toHaveBeenCalled();
    });

    it('still records a deletion even though nothing "changed"', async () => {
      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'deleted',
        before: service.snapshotFromAiSystem(systemFixture()),
        after: null,
      });

      expect(db.aiSystemChangeLog.create).toHaveBeenCalledTimes(1);
    });

    it('never throws when the ledger write fails', async () => {
      // The mutation being recorded already committed; surfacing an error here
      // would fail a request whose work actually succeeded.
      (db.aiSystemChangeLog.create as jest.Mock).mockRejectedValue(new Error('db down'));

      await expect(
        service.record({
          aiSystemId: AI_SYSTEM_ID,
          organizationId: ORG,
          changeType: 'updated',
          before: service.snapshotFromAiSystem(systemFixture()),
          after: service.snapshotFromAiSystem(systemFixture({ version: '3.0.0' })),
        }),
      ).resolves.toBeNull();
    });

    it('honours a caller-supplied accuracy threshold', async () => {
      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'connector_sync',
        before: { accuracyMetrics: { accuracy: 0.91 } },
        after: { accuracyMetrics: { accuracy: 0.9 } },
        ctx: { accuracyThreshold: 0.001 },
      });

      const { data } = (db.aiSystemChangeLog.create as jest.Mock).mock.calls[0][0];
      expect(data.verdict).toBe(AiModificationVerdict.substantial);
    });
  });

  describe('technical file escalation', () => {
    it('flags the Annex IV document on a substantial verdict', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: AnnexIvStatus.complete,
      });

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before: service.snapshotFromAiSystem(systemFixture()),
        after: service.snapshotFromAiSystem(systemFixture({ riskCategory: 'limited_risk' })),
      });

      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: 'axiv_1' },
        data: { status: AnnexIvStatus.needs_update },
      });
    });

    it('flags the document on needs_review too', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: AnnexIvStatus.draft,
      });

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before: service.snapshotFromAiSystem(systemFixture()),
        after: service.snapshotFromAiSystem(systemFixture({ purpose: 'Something else.' })),
      });

      expect(db.annexIvDocument.update).toHaveBeenCalled();
    });

    it('does not flag the document on a minor verdict', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: AnnexIvStatus.complete,
      });

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'connector_sync',
        before: { gitCommitSha: 'abc1234' },
        after: { gitCommitSha: 'def5678' },
      });

      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('leaves an archived document alone', async () => {
      // An archived file documents a retired system; re-opening it would
      // misrepresent a system that is no longer on the market.
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: AnnexIvStatus.archived,
      });

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before: service.snapshotFromAiSystem(systemFixture()),
        after: service.snapshotFromAiSystem(systemFixture({ riskCategory: 'limited_risk' })),
      });

      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('does not re-flag a document already needing update', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: AnnexIvStatus.needs_update,
      });

      await service.record({
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG,
        changeType: 'updated',
        before: service.snapshotFromAiSystem(systemFixture()),
        after: service.snapshotFromAiSystem(systemFixture({ riskCategory: 'limited_risk' })),
      });

      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('tolerates a system with no technical file yet', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(null);

      await expect(
        service.record({
          aiSystemId: AI_SYSTEM_ID,
          organizationId: ORG,
          changeType: 'updated',
          before: service.snapshotFromAiSystem(systemFixture()),
          after: service.snapshotFromAiSystem(
            systemFixture({ riskCategory: 'limited_risk' }),
          ),
        }),
      ).resolves.not.toBeNull();
      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });
  });

  describe('listUnreviewed', () => {
    it('asks only for unsigned-off substantial and review entries', async () => {
      (db.aiSystemChangeLog.findMany as jest.Mock).mockResolvedValue([]);
      await service.listUnreviewed(ORG);

      const arg = (db.aiSystemChangeLog.findMany as jest.Mock).mock.calls[0][0];
      expect(arg.where.organizationId).toBe(ORG);
      expect(arg.where.reviewedAt).toBeNull();
      expect(arg.where.verdict.in).toEqual([
        AiModificationVerdict.substantial,
        AiModificationVerdict.needs_review,
      ]);
    });
  });

  describe('review', () => {
    it('rejects an entry from another organization', async () => {
      (db.aiSystemChangeLog.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.review({
          entryId: 'aicl_1',
          organizationId: 'org_other',
          memberId: 'mem_1',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('stamps the reviewer without altering the recorded verdict', async () => {
      (db.aiSystemChangeLog.findFirst as jest.Mock).mockResolvedValue({
        id: 'aicl_1',
        rationale: 'Original engine rationale.',
      });
      (db.aiSystemChangeLog.update as jest.Mock).mockResolvedValue({ id: 'aicl_1' });

      await service.review({
        entryId: 'aicl_1',
        organizationId: ORG,
        memberId: 'mem_1',
      });

      const { data } = (db.aiSystemChangeLog.update as jest.Mock).mock.calls[0][0];
      expect(data.reviewedById).toBe('mem_1');
      expect(data.reviewedAt).toBeInstanceOf(Date);
      expect(data).not.toHaveProperty('verdict');
    });

    it('records an override alongside the original rationale', async () => {
      (db.aiSystemChangeLog.findFirst as jest.Mock).mockResolvedValue({
        id: 'aicl_1',
        rationale: 'Original engine rationale.',
      });
      (db.aiSystemChangeLog.update as jest.Mock).mockResolvedValue({ id: 'aicl_1' });

      await service.review({
        entryId: 'aicl_1',
        organizationId: ORG,
        memberId: 'mem_1',
        finalVerdict: AiModificationVerdict.minor,
        note: 'Wording clarification only, purpose unchanged.',
      });

      const { data } = (db.aiSystemChangeLog.update as jest.Mock).mock.calls[0][0];
      expect(data.verdict).toBe(AiModificationVerdict.minor);
      expect(data.rationale).toContain('Original engine rationale.');
      expect(data.rationale).toContain('Reviewer: Wording clarification only');
    });
  });
});
