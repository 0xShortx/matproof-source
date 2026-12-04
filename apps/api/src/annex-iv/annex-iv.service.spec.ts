import { BadRequestException, NotFoundException } from '@nestjs/common';

const triggerMock = jest.fn();
const runsRetrieveMock = jest.fn();

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: (...args: unknown[]) => triggerMock(...args) },
  runs: { retrieve: (...args: unknown[]) => runsRetrieveMock(...args) },
}));

jest.mock('@matproof/db', () => ({
  hasModule: jest.fn().mockResolvedValue(true),
  // The service now reaches the shared connector-sync module, which pulls in
  // the substantial-modification engine; that reads this enum at module load.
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
    aiSystem: { findFirst: jest.fn() },
    annexIvDocument: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  },
}));

import { db } from '@matproof/db';
import { AnnexIvService } from './annex-iv.service';
import { GithubConnector } from './connectors/github.connector';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector } from './connectors/mlflow.connector';

const ORG_A = 'org_aaa';
const ORG_B = 'org_bbb';
const AI = 'ais_high_risk';

const aiSystemFixture = {
  id: AI,
  name: 'Test System',
  organizationId: ORG_A,
  version: '1.0.0',
  description: 'Test',
  purpose: 'Test',
  provider: 'Acme',
  providerType: 'in_house',
  riskCategory: 'high_risk',
  annexIiiCategory: 'employment_workers',
  conformityStatus: 'not_started',
  isGpaiModel: false,
  gpaiHasSystemicRisk: false,
  gpaiEstimatedFlops: null,
  gpaiModelCardUrl: null,
  gpaiTrainingDataSummary: null,
  gpaiCopyrightPolicy: false,
  humanOversightType: 'human_in_the_loop',
  deployedAt: null,
  lastAssessedAt: null,
  updatedAt: new Date('2026-05-23T00:00:00Z'),
};

describe('AnnexIvService', () => {
  let service: AnnexIvService;
  let huggingFace: jest.Mocked<HuggingFaceConnector>;
  let mlflow: jest.Mocked<MlflowConnector>;
  let github: jest.Mocked<GithubConnector>;

  beforeEach(() => {
    jest.clearAllMocks();
    huggingFace = {
      source: 'huggingface',
      fetchModelMetadata: jest.fn(),
      mapToAnnexIvPatch: jest.fn(),
    } as unknown as jest.Mocked<HuggingFaceConnector>;
    mlflow = {
      source: 'mlflow',
      fetchModelMetadata: jest.fn(),
      mapToAnnexIvPatch: jest.fn(),
    } as unknown as jest.Mocked<MlflowConnector>;
    github = {
      source: 'github',
      fetchModelMetadata: jest.fn(),
      mapToAnnexIvPatch: jest.fn(),
      extractRootFields: jest.fn(),
    } as unknown as jest.Mocked<GithubConnector>;
    service = new AnnexIvService(
      huggingFace,
      mlflow,
      github,
      // PDF rendering has its own suite (version-pdf.spec.ts); here the
      // attachments service only needs to satisfy constructor injection.
      { uploadToS3: jest.fn() } as unknown as import('../attachments/attachments.service').AttachmentsService,
    );
  });

  // ---------- getRunStatus self-healing ----------

  describe('getRunStatus self-healing', () => {
    const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

    it('clears the run pointer once the run completes', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_1',
        generationStartedAt: minutesAgo(2),
        llmDraftedAt: new Date(),
      });
      runsRetrieveMock.mockResolvedValue({ isCompleted: true, isSuccess: true });
      (db.annexIvDocument.update as jest.Mock).mockResolvedValue({});

      const res = await service.getRunStatus(AI, ORG_A);

      expect(res.isGenerating).toBe(false);
      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: 'axiv_1' },
        data: { triggerRunId: null },
      });
    });

    it('abandons a run that has been in flight far too long', async () => {
      // The real failure: a run died without clearing itself, so the button's
      // initial state stayed "Generating…" on every page load — for 12 hours,
      // with no way to retry.
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_stuck',
        generationStartedAt: minutesAgo(720),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({ isCompleted: false });
      (db.annexIvDocument.update as jest.Mock).mockResolvedValue({});

      const res = await service.getRunStatus(AI, ORG_A);

      expect(res.isGenerating).toBe(false);
      expect(res.error).toMatch(/did not finish/i);
      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: 'axiv_1' },
        data: { triggerRunId: null },
      });
    });

    it('leaves a genuinely in-flight run alone', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_live',
        generationStartedAt: minutesAgo(2),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({ isCompleted: false });

      const res = await service.getRunStatus(AI, ORG_A);

      expect(res.isGenerating).toBe(true);
      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('clears the pointer when the run cannot be retrieved at all', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_gone',
        generationStartedAt: minutesAgo(5),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockRejectedValue(new Error('not found'));
      (db.annexIvDocument.update as jest.Mock).mockResolvedValue({});

      const res = await service.getRunStatus(AI, ORG_A);

      expect(res.isGenerating).toBe(false);
      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: 'axiv_1' },
        data: { triggerRunId: null },
      });
    });
  });

  // ---------- generateDraft preconditions ----------

  describe('generateDraft preconditions', () => {
    const doc = { id: 'axiv_1', status: 'draft' };

    it('refuses a system that is not high-risk', async () => {
      // Art. 11 is a Chapter III Section 2 obligation. Drafting one for a
      // limited-risk system implies a scope answer the provider never gave.
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(doc);
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({ id: AI });
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({
        riskCategory: 'limited_risk',
        purpose: 'x',
        description: 'x',
        provider: 'x',
      });

      await expect(service.generateDraft(AI, ORG_A)).rejects.toThrow(/high-risk/i);
    });

    it('refuses when the inputs Annex IV §1 requires are empty', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(doc);
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({ id: AI });
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({
        riskCategory: 'high_risk',
        purpose: '   ',
        description: null,
        provider: null,
      });

      await expect(service.generateDraft(AI, ORG_A)).rejects.toThrow(
        /intended purpose, description, provider/,
      );
    });

    it('proceeds when the system is high-risk and populated', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(doc);
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({ id: AI });
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({
        riskCategory: 'high_risk',
        purpose: 'Rank job applicants.',
        description: 'Screens CVs.',
        provider: 'Acme',
      });
      triggerMock.mockResolvedValue({ id: 'run_1' });
      (db.annexIvDocument.update as jest.Mock).mockResolvedValue({});

      await expect(service.generateDraft(AI, ORG_A)).resolves.toEqual({
        runId: 'run_1',
        annexIvId: 'axiv_1',
      });
    });
  });

  // ---------- getOrCreate ----------

  describe('getOrCreate', () => {
    it('returns the existing document when one is present', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      const existing = { id: 'axiv_1', aiSystemId: AI, status: 'draft' };
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(existing);

      const result = await service.getOrCreate(AI, ORG_A);
      expect(result).toBe(existing);
      expect(db.annexIvDocument.create).not.toHaveBeenCalled();
    });

    it('bootstraps a draft document when none exists', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI, name: 'Test' });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(null);
      (db.annexIvDocument.create as jest.Mock).mockResolvedValue({
        id: 'axiv_new',
        aiSystemId: AI,
        organizationId: ORG_A,
        status: 'draft',
      });

      const result = await service.getOrCreate(AI, ORG_A);
      expect(result.id).toBe('axiv_new');
      expect(db.annexIvDocument.create).toHaveBeenCalledWith({
        data: {
          aiSystemId: AI,
          organizationId: ORG_A,
          status: 'draft',
        },
      });
    });

    it('throws 404 when the AI system belongs to a different org (cross-org guard)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getOrCreate(AI, ORG_B)).rejects.toThrow(
        NotFoundException,
      );
      expect(db.annexIvDocument.findUnique).not.toHaveBeenCalled();
    });
  });

  // ---------- update ----------

  describe('update', () => {
    it('updates only the fields present in the DTO', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args.data);

      await service.update(AI, ORG_A, {
        generalDescription: { intendedPurpose: 'edited' },
      } as any);

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.generalDescription).toEqual({ intendedPurpose: 'edited' });
      expect(callArg.data.detailedDescription).toBeUndefined();
    });

    it('bumps version on section edits', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args.data);

      await service.update(AI, ORG_A, {
        riskManagement: { riskAssessmentProcess: 'updated' },
      } as any);

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.version).toEqual({ increment: 1 });
    });

    it('does NOT bump version on a status-only change', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args.data);

      await service.update(AI, ORG_A, { status: 'in_review' as any });

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.version).toBeUndefined();
      expect(callArg.data.status).toBe('in_review');
    });

    it('rejects section edits when status is complete', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'complete',
      });

      await expect(
        service.update(AI, ORG_A, {
          generalDescription: { intendedPurpose: 'edit blocked' },
        } as any),
      ).rejects.toThrow(BadRequestException);
      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('allows a status-only transition out of complete (e.g. → needs_update)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'complete',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args.data);

      await service.update(AI, ORG_A, { status: 'needs_update' as any });
      expect(db.annexIvDocument.update).toHaveBeenCalled();
    });

    it('rejects all edits when status is archived', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'archived',
      });

      await expect(
        service.update(AI, ORG_A, { status: 'draft' as any }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ---------- generateAndCacheAiBom ----------

  describe('generateAndCacheAiBom', () => {
    it('cross-org guard: 404 when AI system is not in the requesting org', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(
        service.generateAndCacheAiBom(AI, ORG_B),
      ).rejects.toThrow(NotFoundException);
    });

    it('returns a JSON-LD BOM and writes it back to the AnnexIvDocument', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture);
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        version: 2,
        generalDescription: null,
        detailedDescription: null,
        gitRepoUrl: null,
        gitCommitSha: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      const bom = await service.generateAndCacheAiBom(AI, ORG_A);

      expect(bom['@context']).toContain('matproof.com/ai-bom');
      expect(bom.aiSystem['@id']).toBe(AI);
      expect(bom.annexIvVersion).toBe(2);

      // BOM cached back onto the document
      const updateArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(updateArg.data.aiBomJson).toBeDefined();
      expect(updateArg.data.aiBomGeneratedAt).toBeInstanceOf(Date);
    });

    it('bootstraps a draft AnnexIvDocument when none exists, then caches BOM', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue(aiSystemFixture);
      (db.annexIvDocument.findUnique as jest.Mock)
        .mockResolvedValueOnce(null) // generateAndCacheAiBom: no doc yet
        .mockResolvedValueOnce(null); // getOrCreate: still no doc, will create
      (db.annexIvDocument.create as jest.Mock).mockResolvedValue({
        id: 'axiv_new',
        aiSystemId: AI,
        organizationId: ORG_A,
        status: 'draft',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      const bom = await service.generateAndCacheAiBom(AI, ORG_A);

      expect(bom.annexIvVersion).toBeNull(); // No annexIv at BOM-build time
      expect(db.annexIvDocument.create).toHaveBeenCalled();
      expect(db.annexIvDocument.update).toHaveBeenCalled();
    });
  });

  // ---------- syncFromConnector ----------

  describe('syncFromConnector', () => {
    beforeEach(() => {
      huggingFace.fetchModelMetadata.mockResolvedValue({
        source: 'huggingface',
        entityId: 'meta-llama/Llama-2-7b',
        fetchedAt: '2026-05-23T00:00:00Z',
        patch: {
          generalDescription: { intendedPurpose: 'Text generation from HF' },
          detailedDescription: { systemArchitecture: 'library: transformers' },
        },
        raw: { id: 'meta-llama/Llama-2-7b' },
      });
    });

    it('merges connector patch into a fresh draft document', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        generalDescription: null,
        detailedDescription: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      const { result } = await service.syncFromConnector(AI, ORG_A, {
        source: 'huggingface',
        entityId: 'meta-llama/Llama-2-7b',
      });

      expect(huggingFace.fetchModelMetadata).toHaveBeenCalledWith(
        'meta-llama/Llama-2-7b',
      );
      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.generalDescription).toEqual({
        intendedPurpose: 'Text generation from HF',
      });
      expect(callArg.data.detailedDescription).toEqual({
        systemArchitecture: 'library: transformers',
      });
      expect(callArg.data.version).toEqual({ increment: 1 });
      expect(result.source).toBe('huggingface');
    });

    it('preserves existing user-edited fields (non-destructive by default)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        generalDescription: { intendedPurpose: 'USER VALUE — do not overwrite' },
        detailedDescription: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      await service.syncFromConnector(AI, ORG_A, {
        source: 'huggingface',
        entityId: 'meta-llama/Llama-2-7b',
      });

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.generalDescription).toBeUndefined();
      expect(callArg.data.detailedDescription).toEqual({
        systemArchitecture: 'library: transformers',
      });
    });

    it('overwrites existing fields when force=true', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        generalDescription: { intendedPurpose: 'OLD VALUE' },
        detailedDescription: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      await service.syncFromConnector(AI, ORG_A, {
        source: 'huggingface',
        entityId: 'meta-llama/Llama-2-7b',
        force: true,
      });

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.generalDescription).toEqual({
        intendedPurpose: 'Text generation from HF',
      });
    });

    it('rejects sync into archived documents', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'archived',
      });

      await expect(
        service.syncFromConnector(AI, ORG_A, {
          source: 'huggingface',
          entityId: 'meta-llama/Llama-2-7b',
        }),
      ).rejects.toThrow(BadRequestException);
      expect(huggingFace.fetchModelMetadata).not.toHaveBeenCalled();
    });

    it('rejects sync into complete documents without force', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'complete',
      });

      await expect(
        service.syncFromConnector(AI, ORG_A, {
          source: 'huggingface',
          entityId: 'meta-llama/Llama-2-7b',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('allows sync into complete documents WITH force=true', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'complete',
        generalDescription: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);

      await expect(
        service.syncFromConnector(AI, ORG_A, {
          source: 'huggingface',
          entityId: 'meta-llama/Llama-2-7b',
          force: true,
        }),
      ).resolves.toBeDefined();
    });

    it('returns 400 for not-yet-implemented sources (sagemaker)', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
      });

      await expect(
        service.syncFromConnector(AI, ORG_A, {
          source: 'sagemaker' as any,
          entityId: 'endpoint-name',
        }),
      ).rejects.toThrow(/not yet implemented/);
    });

    // ---------- MLflow routing ----------

    it('routes mlflow with serverUrl + bearerToken to the MLflow connector', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        generalDescription: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);
      mlflow.fetchModelMetadata.mockResolvedValue({
        source: 'mlflow',
        entityId: 'fraud-detector/3',
        fetchedAt: '2026-05-23T00:00:00Z',
        patch: { generalDescription: { intendedPurpose: 'Fraud detection' } },
        raw: {},
      });

      await service.syncFromConnector(AI, ORG_A, {
        source: 'mlflow' as any,
        entityId: 'fraud-detector/3',
        serverUrl: 'https://mlflow.example.com',
        bearerToken: 'tok_123',
      });

      expect(mlflow.fetchModelMetadata).toHaveBeenCalledWith('fraud-detector/3', {
        serverUrl: 'https://mlflow.example.com',
        bearerToken: 'tok_123',
      });
    });

    it('rejects mlflow sync without serverUrl', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
      });

      await expect(
        service.syncFromConnector(AI, ORG_A, {
          source: 'mlflow' as any,
          entityId: 'fraud-detector/3',
        }),
      ).rejects.toThrow(/serverUrl/);
      expect(mlflow.fetchModelMetadata).not.toHaveBeenCalled();
    });

    // ---------- GitHub routing + rootFields ----------

    it('routes github with optional token to the GitHub connector', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        gitRepoUrl: null,
        gitCommitSha: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);
      github.fetchModelMetadata.mockResolvedValue({
        source: 'github',
        entityId: 'anthropics/claude-code',
        fetchedAt: '2026-05-23T00:00:00Z',
        patch: {
          generalDescription: { intendedPurpose: 'CLI for Claude' },
        },
        rootFields: {
          gitRepoUrl: 'https://github.com/anthropics/claude-code',
          gitCommitSha: 'abc123def',
        },
        raw: {},
      });

      await service.syncFromConnector(AI, ORG_A, {
        source: 'github' as any,
        entityId: 'anthropics/claude-code',
        githubToken: 'ghp_test',
      });

      expect(github.fetchModelMetadata).toHaveBeenCalledWith(
        'anthropics/claude-code',
        { token: 'ghp_test' },
      );

      // Root fields applied alongside the section patch
      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.gitRepoUrl).toBe(
        'https://github.com/anthropics/claude-code',
      );
      expect(callArg.data.gitCommitSha).toBe('abc123def');
    });

    it('preserves existing gitRepoUrl unless force=true', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        gitRepoUrl: 'https://github.com/user/USER-EDITED-FORK',
        gitCommitSha: null,
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);
      github.fetchModelMetadata.mockResolvedValue({
        source: 'github',
        entityId: 'anthropics/claude-code',
        fetchedAt: '2026-05-23T00:00:00Z',
        patch: {},
        rootFields: {
          gitRepoUrl: 'https://github.com/anthropics/claude-code',
          gitCommitSha: 'abc123',
        },
        raw: {},
      });

      await service.syncFromConnector(AI, ORG_A, {
        source: 'github' as any,
        entityId: 'anthropics/claude-code',
      });

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      // gitRepoUrl preserved
      expect(callArg.data.gitRepoUrl).toBeUndefined();
      // gitCommitSha was null → filled
      expect(callArg.data.gitCommitSha).toBe('abc123');
    });

    it('overwrites gitRepoUrl when force=true', async () => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        status: 'draft',
        gitRepoUrl: 'https://github.com/user/OLD',
        gitCommitSha: 'old_sha',
      });
      (db.annexIvDocument.update as jest.Mock).mockImplementation((args) => args);
      github.fetchModelMetadata.mockResolvedValue({
        source: 'github',
        entityId: 'anthropics/claude-code',
        fetchedAt: '2026-05-23T00:00:00Z',
        patch: {},
        rootFields: {
          gitRepoUrl: 'https://github.com/anthropics/claude-code',
          gitCommitSha: 'new_sha',
        },
        raw: {},
      });

      await service.syncFromConnector(AI, ORG_A, {
        source: 'github' as any,
        entityId: 'anthropics/claude-code',
        force: true,
      });

      const callArg = (db.annexIvDocument.update as jest.Mock).mock.calls[0][0];
      expect(callArg.data.gitRepoUrl).toBe(
        'https://github.com/anthropics/claude-code',
      );
      expect(callArg.data.gitCommitSha).toBe('new_sha');
    });
  });

  // ---------- generateDraft ----------

  describe('generateDraft', () => {
    beforeEach(() => {
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI });
    });

    it('throws when the doc is archived', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_archived',
        aiSystemId: AI,
        status: 'archived',
      });

      await expect(service.generateDraft(AI, ORG_A)).rejects.toThrow(
        BadRequestException,
      );
      expect(triggerMock).not.toHaveBeenCalled();
    });

    it('fires annex-iv-generator and stamps the runId', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        aiSystemId: AI,
        status: 'draft',
      });
      // getOrCreate's lookup, then the precondition lookup: high-risk and
      // populated, so the draft is allowed to proceed.
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({ id: AI });
      (db.aiSystem.findFirst as jest.Mock).mockResolvedValueOnce({
        riskCategory: 'high_risk',
        purpose: 'Rank job applicants.',
        description: 'Screens CVs.',
        provider: 'Acme',
      });
      triggerMock.mockResolvedValue({ id: 'run_abc' });
      (db.annexIvDocument.update as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
      });

      const result = await service.generateDraft(AI, ORG_A);

      expect(triggerMock).toHaveBeenCalledWith('annex-iv-generator', {
        annexIvId: 'axiv_1',
        aiSystemId: AI,
        organizationId: ORG_A,
      });
      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: 'axiv_1' },
        data: expect.objectContaining({
          triggerRunId: 'run_abc',
          generationStartedAt: expect.any(Date),
        }),
      });
      expect(result).toEqual({ runId: 'run_abc', annexIvId: 'axiv_1' });
    });
  });

  // ---------- getRunStatus ----------

  describe('getRunStatus', () => {
    it('throws 404 when no doc exists', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getRunStatus(AI, ORG_B)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('returns synthetic completed shape when no triggerRunId is set', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: null,
        generationStartedAt: null,
        llmDraftedAt: null,
      });

      const result = await service.getRunStatus(AI, ORG_A);
      expect(result).toEqual({
        isGenerating: false,
        isCompleted: true,
        isSuccess: false,
        runId: null,
        startedAt: null,
        error: null,
      });
      expect(runsRetrieveMock).not.toHaveBeenCalled();
    });

    it('reports isGenerating: true for an in-flight run', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_inflight',
        // Recent on purpose: a genuinely in-flight run. The old fixture used a
        // fixed date that is now months in the past, which the staleness rule
        // correctly treats as abandoned.
        generationStartedAt: new Date(Date.now() - 60_000),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: false,
        isSuccess: false,
      });

      const result = await service.getRunStatus(AI, ORG_A);
      expect(result.isGenerating).toBe(true);
      expect(result.isCompleted).toBe(false);
      expect(result.error).toBeNull();
    });

    it('surfaces error.message when the run completed unsuccessfully', async () => {
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_failed',
        generationStartedAt: new Date('2026-05-27T10:00:00Z'),
        llmDraftedAt: null,
      });
      runsRetrieveMock.mockResolvedValue({
        isCompleted: true,
        isSuccess: false,
        error: { message: 'schema validation failed' },
      });

      const result = await service.getRunStatus(AI, ORG_A);
      expect(result.isSuccess).toBe(false);
      expect(result.error).toBe('schema validation failed');
    });

    it('falls back to llmDraftedAt when runs.retrieve throws', async () => {
      const drafted = new Date('2026-05-27T10:00:00Z');
      (db.annexIvDocument.findFirst as jest.Mock).mockResolvedValue({
        id: 'axiv_1',
        triggerRunId: 'run_stale',
        generationStartedAt: drafted,
        llmDraftedAt: drafted,
      });
      runsRetrieveMock.mockRejectedValue(new Error('unknown run'));

      const result = await service.getRunStatus(AI, ORG_A);
      expect(result.isCompleted).toBe(true);
      expect(result.isSuccess).toBe(true);
      expect(result.error).toBeNull();
    });
  });
});
