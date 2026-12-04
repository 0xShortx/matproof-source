import { NotFoundException } from '@nestjs/common';

// Mock Trigger.dev SDK before importing service.
const triggerMock = jest.fn();
const runsRetrieveMock = jest.fn();

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: (...args: unknown[]) => triggerMock(...args) },
  runs: { retrieve: (...args: unknown[]) => runsRetrieveMock(...args) },
}));

// Mock the Prisma client. Only stub the entry points the service uses.
jest.mock('@matproof/db', () => ({
  // The service now transitively imports the change ledger, which reads these
  // enums at module load — they must exist on the mock or the suite cannot boot.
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
  SignatureEntityType: {
    evidence_submission: 'evidence_submission',
    policy: 'policy',
    fria: 'fria',
    ai_declaration: 'ai_declaration',
    control_test: 'control_test',
    audit_report: 'audit_report',
  },
  db: {
    aiSystem: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
    },
    aiConformityAssessment: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    risk: {
      create: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

import { db } from '@matproof/db';
import { AiSystemsService } from './ai-systems.service';

const ORG_A = 'org_aaa';
const ORG_B = 'org_bbb';
const AI_SYSTEM_ID = 'ais_test';

function aiSystemFixture(overrides: any = {}) {
  return {
    id: AI_SYSTEM_ID,
    organizationId: ORG_A,
    name: 'Test System',
    description: 'A high-risk hiring screener',
    provider: null,
    riskCategory: 'not_classified' as const,
    annexIiiCategory: null,
    conformityAssessments: [],
    ...overrides,
  };
}

// Stubbed AttachmentsService for constructor-injection. Individual tests
// reassign the mock methods as needed.
const attachmentsServiceStub = {
  uploadAttachment: jest.fn(),
  getAttachments: jest.fn(),
  deleteAttachment: jest.fn(),
} as unknown as import('../attachments/attachments.service').AttachmentsService;

// The change ledger is exercised by its own suite (substantial-modification.spec.ts
// + change-ledger.service.spec.ts); here it only needs to satisfy injection.
const changeLedgerStub = () =>
  ({
    record: jest.fn().mockResolvedValue(null),
    snapshotFromAiSystem: jest.fn().mockReturnValue(null),
  }) as unknown as import('./change-ledger.service').ChangeLedgerService;

describe('AiSystemsService (conformity-checklist polling)', () => {
  let service: AiSystemsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AiSystemsService(
      attachmentsServiceStub,
      { create: jest.fn() } as never,
      changeLedgerStub(),
    );
  });

  // ---------- BYO signed declaration upload ----------

  describe('uploadSignedDeclaration', () => {
    const ACA = 'aca_1';
    const pdf = Buffer.from('%PDF-1.7\nsigned declaration bytes').toString('base64');
    const signCreate = jest.fn().mockResolvedValue({ id: 'sig_1' });
    const uploadToS3 = jest.fn().mockResolvedValue('org_aaa/attachments/ai_declaration_signed/aca_1/x.pdf');

    function svc() {
      (attachmentsServiceStub as any).uploadToS3 = uploadToS3;
      return new AiSystemsService(
        attachmentsServiceStub,
        { create: signCreate } as never,
        changeLedgerStub(),
      );
    }

    it('rejects a non-PDF payload', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture());
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({ id: ACA });
      await expect(
        svc().uploadSignedDeclaration(AI_SYSTEM_ID, ACA, ORG_A, 'mem_1', {
          fileData: Buffer.from('not a pdf').toString('base64'),
        } as never),
      ).rejects.toThrow(/not a valid PDF/);
    });

    it('rejects an assessment from another org', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture());
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(
        svc().uploadSignedDeclaration(AI_SYSTEM_ID, ACA, ORG_A, 'mem_1', { fileData: pdf } as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('stores the PDF, marks declaration generated, and attests the upload', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture());
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({ id: ACA });
      (db.aiConformityAssessment.update as jest.Mock).mockResolvedValue({ id: ACA, declarationGenerated: true });
      const res = await svc().uploadSignedDeclaration(AI_SYSTEM_ID, ACA, ORG_A, 'mem_1', {
        fileData: pdf,
        signatory: 'Dr. Maria Schmidt',
        signatoryRole: 'CTO',
      } as never);
      expect(uploadToS3).toHaveBeenCalledWith(
        expect.any(Buffer), expect.any(String), 'application/pdf', ORG_A, 'ai_declaration_signed', ACA,
      );
      expect(db.aiConformityAssessment.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ declarationGenerated: true, signatory: 'Dr. Maria Schmidt' }) }),
      );
      expect(signCreate).toHaveBeenCalledWith(
        expect.objectContaining({ entityType: 'ai_declaration', entityId: ACA, content: expect.objectContaining({ source: 'externally_signed_upload' }) }),
      );
      expect(res.attested).toBe(true);
    });
  });

  // ---------- classify persists runId on the new assessment ----------

  describe('classify → persists triggerRunId on AiConformityAssessment', () => {
    it('writes runId + generationStartedAt after firing the task for high-risk', async () => {
      // findById is called twice in classify(); both should return the system.
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture());
      (db.aiSystem.update as jest.Mock).mockResolvedValue(
        aiSystemFixture({ riskCategory: 'high_risk' }),
      );
      (db.aiConformityAssessment.create as jest.Mock).mockResolvedValue({
        id: 'aca_new',
      });
      triggerMock.mockResolvedValue({ id: 'run_xyz' });

      await service.classify(AI_SYSTEM_ID, ORG_A, {
        isAnnexIii: true,
        annexIiiCategory: 'employment_workers',
      } as any);

      // The classify path calls aiConformityAssessment.update exactly
      // once — to write the runId after tasks.trigger().
      expect(db.aiConformityAssessment.update).toHaveBeenCalledTimes(1);
      const updateArg = (db.aiConformityAssessment.update as jest.Mock).mock
        .calls[0][0];
      expect(updateArg.where).toEqual({ id: 'aca_new' });
      expect(updateArg.data.triggerRunId).toBe('run_xyz');
      expect(updateArg.data.generationStartedAt).toBeInstanceOf(Date);
    });

    it('does NOT crash classify when tasks.trigger throws (fire-and-forget semantics preserved)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture());
      (db.aiSystem.update as jest.Mock).mockResolvedValue(
        aiSystemFixture({ riskCategory: 'high_risk' }),
      );
      (db.aiConformityAssessment.create as jest.Mock).mockResolvedValue({
        id: 'aca_new',
      });
      triggerMock.mockRejectedValue(new Error('Trigger.dev down'));

      // Classify still returns the updated system; the trigger
      // failure is caught and logged, not propagated.
      await expect(
        service.classify(AI_SYSTEM_ID, ORG_A, {
          isAnnexIii: true,
          annexIiiCategory: 'employment_workers',
        } as any),
      ).resolves.toBeDefined();

      // Since tasks.trigger rejected, we never update the assessment
      // with a runId.
      expect(db.aiConformityAssessment.update).not.toHaveBeenCalled();
    });
  });

  // ---------- getChecklistRunStatus ----------

  describe('getChecklistRunStatus', () => {
    it('throws 404 when no conformity assessment exists for the org', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue(null);

      await expect(
        service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_B),
      ).rejects.toThrow(NotFoundException);
      expect(runsRetrieveMock).not.toHaveBeenCalled();
    });

    it('returns synthetic completed shape when triggerRunId is null', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: 'aca_1',
        triggerRunId: null,
        generationStartedAt: null,
        steps: [{ id: 'step_1', title: 'Art. 9 RM' }],
      });

      const result = await service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_A);

      expect(result.isGenerating).toBe(false);
      expect(result.isCompleted).toBe(true);
      expect(result.isSuccess).toBe(true);
      expect(result.runId).toBeNull();
      expect(runsRetrieveMock).not.toHaveBeenCalled();
    });

    it('reports isGenerating while the Trigger.dev run is in-flight', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: 'aca_1',
        triggerRunId: 'run_abc',
        generationStartedAt: new Date(),
        steps: [],
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: false,
        isSuccess: false,
        error: null,
      });

      const result = await service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_A);

      expect(result.isGenerating).toBe(true);
      expect(result.runId).toBe('run_abc');
      expect(runsRetrieveMock).toHaveBeenCalledWith('run_abc');
    });

    it('surfaces the failure message when the run completed unsuccessfully', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: 'aca_1',
        triggerRunId: 'run_err',
        generationStartedAt: new Date(),
        steps: [],
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: true,
        isSuccess: false,
        error: { message: 'OpenAI rate limited' },
      });

      const result = await service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_A);

      expect(result.isCompleted).toBe(true);
      expect(result.isSuccess).toBe(false);
      expect(result.error).toBe('OpenAI rate limited');
    });

    it('falls back to a completed shape if runs.retrieve itself rejects', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: 'aca_1',
        triggerRunId: 'run_gone',
        generationStartedAt: new Date(),
        steps: [{ id: 'step_1' }],
      });
      runsRetrieveMock.mockRejectedValue(new Error('Run not found'));

      const result = await service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_A);

      // UI must stop polling rather than spin forever on a stale runId.
      expect(result.isGenerating).toBe(false);
      expect(result.isCompleted).toBe(true);
      expect(result.error).toBeNull();
    });

    it('parses steps when stored as a JSON string (legacy assessments)', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: 'aca_legacy',
        triggerRunId: null,
        generationStartedAt: null,
        steps: '[{"id":"step_1"}]',
      });

      const result = await service.getChecklistRunStatus(AI_SYSTEM_ID, ORG_A);

      expect(result.isSuccess).toBe(true);
    });
  });

  // ---------- Per-step evidence attachments ----------

  describe('uploadStepAttachment / listStepAttachments / deleteStepAttachment', () => {
    const ASSESSMENT_ID = 'aca_1';
    const STEP_ID = 'step_2';
    const STUB_DTO = {
      fileName: 'evidence.pdf',
      fileType: 'application/pdf',
      fileData: 'aGVsbG8=', // base64('hello')
    } as any;

    beforeEach(() => {
      (
        attachmentsServiceStub.uploadAttachment as jest.Mock
      ).mockReset();
      (attachmentsServiceStub.getAttachments as jest.Mock).mockReset();
      (
        attachmentsServiceStub.deleteAttachment as jest.Mock
      ).mockReset();
    });

    it('rejects upload when assessment is in a different org (cross-org guard)', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue(
        null,
      );

      await expect(
        service.uploadStepAttachment(
          AI_SYSTEM_ID,
          ASSESSMENT_ID,
          STEP_ID,
          ORG_B,
          STUB_DTO,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(
        attachmentsServiceStub.uploadAttachment as jest.Mock,
      ).not.toHaveBeenCalled();
    });

    it('rejects upload when the stepId is not in the assessment.steps array', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: ASSESSMENT_ID,
        steps: [{ id: 'step_1' }, { id: 'step_3' }],
      });

      await expect(
        service.uploadStepAttachment(
          AI_SYSTEM_ID,
          ASSESSMENT_ID,
          STEP_ID,
          ORG_A,
          STUB_DTO,
        ),
      ).rejects.toThrow(NotFoundException);
      expect(
        attachmentsServiceStub.uploadAttachment as jest.Mock,
      ).not.toHaveBeenCalled();
    });

    it('happy path: upload delegates to AttachmentsService with composite entityId + conformity_step entityType', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: ASSESSMENT_ID,
        steps: [{ id: STEP_ID }, { id: 'step_other' }],
      });
      (
        attachmentsServiceStub.uploadAttachment as jest.Mock
      ).mockResolvedValue({ id: 'att_new', name: 'evidence.pdf' });

      const result = await service.uploadStepAttachment(
        AI_SYSTEM_ID,
        ASSESSMENT_ID,
        STEP_ID,
        ORG_A,
        STUB_DTO,
        'usr_test',
      );

      expect(result).toEqual({ id: 'att_new', name: 'evidence.pdf' });
      expect(
        attachmentsServiceStub.uploadAttachment as jest.Mock,
      ).toHaveBeenCalledWith(
        ORG_A,
        `${ASSESSMENT_ID}:${STEP_ID}`, // composite entityId
        'conformity_step',
        STUB_DTO,
        'usr_test',
      );
    });

    it('list returns attachments via AttachmentsService with same composite key', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: ASSESSMENT_ID,
        steps: [{ id: STEP_ID }],
      });
      (
        attachmentsServiceStub.getAttachments as jest.Mock
      ).mockResolvedValue([{ id: 'att_a' }, { id: 'att_b' }]);

      const result = await service.listStepAttachments(
        AI_SYSTEM_ID,
        ASSESSMENT_ID,
        STEP_ID,
        ORG_A,
      );

      expect(result).toHaveLength(2);
      expect(
        attachmentsServiceStub.getAttachments as jest.Mock,
      ).toHaveBeenCalledWith(
        ORG_A,
        `${ASSESSMENT_ID}:${STEP_ID}`,
        'conformity_step',
      );
    });

    it('delete verifies the step then forwards to AttachmentsService', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: ASSESSMENT_ID,
        steps: [{ id: STEP_ID }],
      });

      await service.deleteStepAttachment(
        AI_SYSTEM_ID,
        ASSESSMENT_ID,
        STEP_ID,
        ORG_A,
        'att_to_delete',
      );

      expect(
        attachmentsServiceStub.deleteAttachment as jest.Mock,
      ).toHaveBeenCalledWith(ORG_A, 'att_to_delete');
    });

    it('parses JSON-string steps (legacy assessments) before checking step existence', async () => {
      (db.aiConformityAssessment.findFirst as jest.Mock).mockResolvedValue({
        id: ASSESSMENT_ID,
        // legacy storage path — service.classify writes JSON.stringify(steps)
        steps: JSON.stringify([{ id: STEP_ID }]),
      });
      (
        attachmentsServiceStub.getAttachments as jest.Mock
      ).mockResolvedValue([]);

      await expect(
        service.listStepAttachments(
          AI_SYSTEM_ID,
          ASSESSMENT_ID,
          STEP_ID,
          ORG_A,
        ),
      ).resolves.toEqual([]);
    });
  });
});
