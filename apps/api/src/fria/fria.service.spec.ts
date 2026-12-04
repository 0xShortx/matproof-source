import { BadRequestException, NotFoundException } from '@nestjs/common';

const triggerMock = jest.fn();
const runsRetrieveMock = jest.fn();

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: (...args: unknown[]) => triggerMock(...args) },
  runs: { retrieve: (...args: unknown[]) => runsRetrieveMock(...args) },
}));

jest.mock('@matproof/db', () => ({
  FriaStatus: {
    draft: 'draft',
    in_review: 'in_review',
    approved: 'approved',
    needs_update: 'needs_update',
    archived: 'archived',
  },
  db: {
    fria: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    aiSystem: {
      findFirst: jest.fn(),
    },
    organization: {
      findFirst: jest.fn(),
    },
  },
}));

import { db } from '@matproof/db';
import { FriaService } from './fria.service';

type FriaFixture = {
  id: string;
  organizationId: string;
  aiSystemId: string;
  status: 'draft' | 'in_review' | 'approved' | 'needs_update' | 'archived';
  reasonForAssessment: 'first_use' | 'substantial_modification' | 'periodic_review';
  approvedAt: Date | null;
  approvedById: string | null;
  aiSystem: {
    id: string;
    name: string;
    riskCategory: string;
    annexIiiCategory: string | null;
    purpose: string | null;
    description: string | null;
  };
  approvedBy: null;
};

const ORG_A = 'org_aaa';
const ORG_B = 'org_bbb';
const AI_SYSTEM_ID = 'ais_high_risk';
const MEMBER_ID = 'mem_owner';

function makeFria(overrides: Partial<FriaFixture> = {}): FriaFixture {
  return {
    id: 'fria_1',
    organizationId: ORG_A,
    aiSystemId: AI_SYSTEM_ID,
    status: 'draft',
    reasonForAssessment: 'first_use',
    approvedAt: null,
    approvedById: null,
    aiSystem: {
      id: AI_SYSTEM_ID,
      name: 'Test System',
      riskCategory: 'high_risk',
      annexIiiCategory: 'employment_workers',
      purpose: null,
      description: null,
    },
    approvedBy: null,
    ...overrides,
  };
}

describe('FriaService', () => {
  let service: FriaService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FriaService();
  });

  // ---------- create ----------

  describe('create', () => {
    it('creates a draft FRIA when the AI system exists in the org', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({
        id: AI_SYSTEM_ID,
        name: 'Test',
        riskCategory: 'high_risk',
      });
      const created = makeFria();
      (db.fria.create as jest.Mock).mockResolvedValue(created);

      const result = await service.create(ORG_A, {
        aiSystemId: AI_SYSTEM_ID,
        reasonForAssessment: 'first_use' as any,
      });

      expect(result).toBe(created);
      expect(db.aiSystem.findFirst).toHaveBeenCalledWith({
        where: { id: AI_SYSTEM_ID, organizationId: ORG_A },
        select: expect.any(Object),
      });
      expect(db.fria.create).toHaveBeenCalledWith({
        data: {
          aiSystemId: AI_SYSTEM_ID,
          organizationId: ORG_A,
          reasonForAssessment: 'first_use',
          status: 'draft',
        },
      });
    });

    it('throws 404 when the AI system is not in the org (cross-org guard)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.create(ORG_A, {
          aiSystemId: AI_SYSTEM_ID,
          reasonForAssessment: 'first_use' as any,
        }),
      ).rejects.toThrow(NotFoundException);
      expect(db.fria.create).not.toHaveBeenCalled();
    });
  });

  // ---------- findById / cross-org ----------

  describe('findById', () => {
    it('returns the FRIA when it belongs to the org', async () => {
      const fria = makeFria();
      (db.fria.findFirst as jest.Mock).mockResolvedValue(fria);

      const result = await service.findById('fria_1', ORG_A);

      expect(result).toBe(fria);
      expect(db.fria.findFirst).toHaveBeenCalledWith({
        where: { id: 'fria_1', organizationId: ORG_A },
        include: expect.any(Object),
      });
    });

    it('throws 404 when the FRIA belongs to a different org (F-002 cross-org guard)', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.findById('fria_1', ORG_B)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  // ---------- updateSections ----------

  describe('updateSections', () => {
    it('updates only the fields present in the DTO', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(makeFria());
      (db.fria.update as jest.Mock).mockResolvedValue(makeFria());

      await service.updateSections('fria_1', ORG_A, {
        systemDescription: { processes: 'edited' },
      } as any);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.systemDescription).toEqual({ processes: 'edited' });
      expect(callArg.data.affectedPersons).toBeUndefined();
    });

    it('rejects edits when status is approved', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'approved' }),
      );

      await expect(
        service.updateSections('fria_1', ORG_A, {
          systemDescription: { processes: 'edited' },
        } as any),
      ).rejects.toThrow(BadRequestException);
      expect(db.fria.update).not.toHaveBeenCalled();
    });

    it('rejects edits when status is archived', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'archived' }),
      );

      await expect(
        service.updateSections('fria_1', ORG_A, {
          systemDescription: { processes: 'edited' },
        } as any),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ---------- submitForReview ----------

  describe('submitForReview', () => {
    it('transitions draft → in_review', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(makeFria({ status: 'draft' }));
      (db.fria.update as jest.Mock).mockImplementation((args) => args);

      await service.submitForReview('fria_1', ORG_A);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.status).toBe('in_review');
    });

    it('transitions needs_update → in_review', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'needs_update' }),
      );
      await service.submitForReview('fria_1', ORG_A);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.status).toBe('in_review');
    });

    it('rejects when already in_review', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'in_review' }),
      );
      await expect(service.submitForReview('fria_1', ORG_A)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('rejects when approved', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'approved' }),
      );
      await expect(service.submitForReview('fria_1', ORG_A)).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  // ---------- approve ----------

  describe('approve', () => {
    it('rejects when called without a memberId (API-key auth)', async () => {
      await expect(
        service.approve('fria_1', ORG_A, undefined),
      ).rejects.toThrow(BadRequestException);
      expect(db.fria.findFirst).not.toHaveBeenCalled();
    });

    it('rejects when status is not in_review', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'draft' }),
      );
      await expect(
        service.approve('fria_1', ORG_A, MEMBER_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('transitions in_review → approved and records approver + timestamp', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'in_review' }),
      );
      (db.fria.update as jest.Mock).mockImplementation((args) => args);

      await service.approve('fria_1', ORG_A, MEMBER_ID);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.status).toBe('approved');
      expect(callArg.data.approvedById).toBe(MEMBER_ID);
      expect(callArg.data.approvedAt).toBeInstanceOf(Date);
    });
  });

  // ---------- markNeedsUpdate ----------

  describe('markNeedsUpdate', () => {
    it('rejects when archived', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'archived' }),
      );
      await expect(
        service.markNeedsUpdate('fria_1', ORG_A),
      ).rejects.toThrow(BadRequestException);
    });

    it('transitions approved → needs_update (re-review after modification)', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'approved' }),
      );
      (db.fria.update as jest.Mock).mockImplementation((args) => args);

      await service.markNeedsUpdate('fria_1', ORG_A);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.status).toBe('needs_update');
    });
  });

  // ---------- archive ----------

  describe('archive', () => {
    it('soft-archives by setting status=archived AND archivedAt', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(makeFria());
      (db.fria.update as jest.Mock).mockImplementation((args) => args);

      await service.archive('fria_1', ORG_A);

      const callArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.status).toBe('archived');
      expect(callArg.data.archivedAt).toBeInstanceOf(Date);
    });
  });

  // ---------- generateDraft ----------

  describe('generateDraft', () => {
    it('rejects when FRIA is archived', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(
        makeFria({ status: 'archived' }),
      );
      await expect(
        service.generateDraft('fria_1', ORG_A),
      ).rejects.toThrow(BadRequestException);
      expect(triggerMock).not.toHaveBeenCalled();
    });

    it('fires the fria-generator task and returns the runId', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(makeFria());
      triggerMock.mockResolvedValue({ id: 'run_xyz' });

      const result = await service.generateDraft('fria_1', ORG_A);

      expect(triggerMock).toHaveBeenCalledWith('fria-generator', {
        friaId: 'fria_1',
        aiSystemId: AI_SYSTEM_ID,
        organizationId: ORG_A,
      });
      expect(result.runId).toBe('run_xyz');
      expect(result.friaId).toBe('fria_1');
    });

    it('persists triggerRunId + generationStartedAt so the UI can resume polling', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(makeFria());
      triggerMock.mockResolvedValue({ id: 'run_xyz' });

      await service.generateDraft('fria_1', ORG_A);

      const updateArg = (db.fria.update as jest.Mock).mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'fria_1' });
      expect(updateArg.data.triggerRunId).toBe('run_xyz');
      expect(updateArg.data.generationStartedAt).toBeInstanceOf(Date);
    });
  });

  // ---------- getRunStatus ----------

  describe('getRunStatus', () => {
    it('throws 404 when the FRIA does not belong to the org', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(service.getRunStatus('fria_1', ORG_B)).rejects.toThrow(
        NotFoundException,
      );
      expect(runsRetrieveMock).not.toHaveBeenCalled();
    });

    it('returns a synthetic completed shape when triggerRunId is null', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue({
        id: 'fria_1',
        triggerRunId: null,
        generationStartedAt: null,
        llmDraftedAt: new Date('2026-05-24T10:00:00Z'),
      });

      const result = await service.getRunStatus('fria_1', ORG_A);

      expect(result.isGenerating).toBe(false);
      expect(result.isCompleted).toBe(true);
      expect(result.isSuccess).toBe(true);
      expect(result.runId).toBeNull();
      expect(runsRetrieveMock).not.toHaveBeenCalled();
    });

    it('reports isGenerating while the Trigger.dev run is in-flight', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue({
        id: 'fria_1',
        triggerRunId: 'run_abc',
        generationStartedAt: new Date(),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: false,
        isSuccess: false,
        error: null,
      });

      const result = await service.getRunStatus('fria_1', ORG_A);

      expect(result.isGenerating).toBe(true);
      expect(result.isCompleted).toBe(false);
      expect(result.runId).toBe('run_abc');
      expect(result.error).toBeNull();
      expect(runsRetrieveMock).toHaveBeenCalledWith('run_abc');
    });

    it('surfaces the failure message when the run completed unsuccessfully', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue({
        id: 'fria_1',
        triggerRunId: 'run_err',
        generationStartedAt: new Date(),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: true,
        isSuccess: false,
        error: { message: 'OpenAI timed out' },
      });

      const result = await service.getRunStatus('fria_1', ORG_A);

      expect(result.isGenerating).toBe(false);
      expect(result.isCompleted).toBe(true);
      expect(result.isSuccess).toBe(false);
      expect(result.error).toBe('OpenAI timed out');
    });

    it('falls back to a completed shape if runs.retrieve itself throws', async () => {
      (db.fria.findFirst as jest.Mock).mockResolvedValue({
        id: 'fria_1',
        triggerRunId: 'run_gone',
        generationStartedAt: new Date(),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockRejectedValue(new Error('Run not found'));

      const result = await service.getRunStatus('fria_1', ORG_A);

      // UI should stop polling rather than spin forever on a stale runId.
      expect(result.isGenerating).toBe(false);
      expect(result.isCompleted).toBe(true);
      expect(result.error).toBeNull();
    });
  });
});
