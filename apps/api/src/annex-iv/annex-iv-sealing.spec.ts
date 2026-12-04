import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';

jest.mock('@trigger.dev/sdk/v3', () => ({
  tasks: { trigger: jest.fn() },
  runs: { retrieve: jest.fn() },
}));

jest.mock('@matproof/db', () => ({
  AnnexIvStatus: {
    draft: 'draft',
    in_review: 'in_review',
    complete: 'complete',
    needs_update: 'needs_update',
    archived: 'archived',
  },
  Prisma: {},
  // Entitlement gate: default to entitled so each suite tests its own subject.
  // Denial has dedicated cases below.
  hasModule: jest.fn().mockResolvedValue(true),
  // The service now reaches the shared connector-sync module, which pulls in
  // the substantial-modification engine; that reads this enum at module load.
  AiModificationVerdict: {
    none: 'none',
    minor: 'minor',
    substantial: 'substantial',
    needs_review: 'needs_review',
  },
  db: {
    aiSystem: { findFirst: jest.fn() },
    annexIvDocument: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    annexIvDocumentVersion: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
  },
}));

import { db, hasModule } from '@matproof/db';
import { AnnexIvService } from './annex-iv.service';

// PDF rendering has its own suite (version-pdf.spec.ts); here the attachments
// service only needs to satisfy constructor injection.
const attachmentsStub = () =>
  ({ uploadToS3: jest.fn().mockResolvedValue('org/attachments/x.pdf') }) as unknown as
    import('../attachments/attachments.service').AttachmentsService;
import { GithubConnector } from './connectors/github.connector';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector } from './connectors/mlflow.connector';
import { computeContentHash, extractSections } from './version-sealer';

const ORG = 'org_aaa';
const AI = 'ais_high_risk';
const DOC = 'axiv_1';

const documentFixture = (overrides: Record<string, unknown> = {}) => ({
  id: DOC,
  aiSystemId: AI,
  organizationId: ORG,
  status: 'draft',
  version: 1,
  generalDescription: { systemName: 'Screener', provider: 'Acme' },
  detailedDescription: { architecture: 'transformer' },
  monitoringControlling: null,
  performanceLimitations: null,
  riskManagement: null,
  changesMade: null,
  standardsApplied: null,
  euDeclaration: null,
  postMarketMonitoring: null,
  aiBomJson: null,
  ...overrides,
});

function makeService() {
  const service = new AnnexIvService(
    {} as HuggingFaceConnector,
    {} as MlflowConnector,
    {} as GithubConnector,
    attachmentsStub(),
  );
  // The BOM generator reads a wide slice of AiSystem; sealing must not depend
  // on it succeeding, so it is stubbed per-test where the result matters.
  jest.spyOn(service, 'generateAndCacheAiBom').mockResolvedValue(null as never);
  return service;
}

describe('AnnexIvService — sealing', () => {
  let service: AnnexIvService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = makeService();
    (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({
      id: AI,
      name: 'Screener',
      riskCategory: 'high_risk',
    });
    (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(documentFixture());
    (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue(null);
    (db.annexIvDocumentVersion.create as jest.Mock).mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => Promise.resolve({ id: 'axivv_1', ...data }),
    );
    (db.annexIvDocument.update as jest.Mock).mockResolvedValue({});
  });

  describe('seal', () => {
    it('writes version 1 for a document with no history', async () => {
      const { version } = await service.seal(AI, ORG, { reason: 'initial' });

      expect(version.versionNumber).toBe(1);
      expect(version.reason).toBe('initial');
      expect(version.contentHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('snapshots all nine sections, including the empty ones', async () => {
      await service.seal(AI, ORG);

      const { data } = (db.annexIvDocumentVersion.create as jest.Mock).mock.calls[0][0];
      expect(Object.keys(data.sections)).toHaveLength(9);
      expect(data.sections.riskManagement).toBeNull();
      expect(data.sections.generalDescription).toEqual({
        systemName: 'Screener',
        provider: 'Acme',
      });
    });

    it('reports which sections were empty at seal time', async () => {
      const { emptySections } = await service.seal(AI, ORG);
      expect(emptySections).toContain('riskManagement');
      expect(emptySections).not.toContain('generalDescription');
    });

    it('increments from the latest existing version', async () => {
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue({
        versionNumber: 7,
        contentHash: 'something-else',
      });

      const { version } = await service.seal(AI, ORG);
      expect(version.versionNumber).toBe(8);
    });

    it('attributes the seal to the acting member', async () => {
      await service.seal(AI, ORG, { sealedById: 'mem_1' });
      const { data } = (db.annexIvDocumentVersion.create as jest.Mock).mock.calls[0][0];
      expect(data.sealedById).toBe('mem_1');
    });

    it('records a system-driven seal with no member', async () => {
      await service.seal(AI, ORG);
      const { data } = (db.annexIvDocumentVersion.create as jest.Mock).mock.calls[0][0];
      expect(data.sealedById).toBeNull();
    });

    it('carries the reason and label onto the sealed row', async () => {
      await service.seal(AI, ORG, {
        reason: 'Substantial modification: base model upgraded',
        versionLabel: 'pre-notified-body submission',
      });
      const { data } = (db.annexIvDocumentVersion.create as jest.Mock).mock.calls[0][0];
      expect(data.reason).toBe('Substantial modification: base model upgraded');
      expect(data.versionLabel).toBe('pre-notified-body submission');
    });

    it('refuses to seal an unchanged document', async () => {
      const sections = extractSections(documentFixture());
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue({
        versionNumber: 3,
        contentHash: computeContentHash(sections, null),
      });

      await expect(service.seal(AI, ORG)).rejects.toThrow(BadRequestException);
      expect(db.annexIvDocumentVersion.create).not.toHaveBeenCalled();
    });

    it('seals an unchanged document when forced', async () => {
      const sections = extractSections(documentFixture());
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue({
        versionNumber: 3,
        contentHash: computeContentHash(sections, null),
      });

      const { version } = await service.seal(AI, ORG, { force: true });
      expect(version.versionNumber).toBe(4);
    });

    it('refuses to seal an archived document', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(
        documentFixture({ status: 'archived' }),
      );
      await expect(service.seal(AI, ORG)).rejects.toThrow(BadRequestException);
    });

    it('resolves a pending needs_update by sealing', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(
        documentFixture({ status: 'needs_update' }),
      );

      await service.seal(AI, ORG);

      expect(db.annexIvDocument.update).toHaveBeenCalledWith({
        where: { id: DOC },
        data: { status: 'complete' },
      });
    });

    it('does not rewrite the status of an already-complete document', async () => {
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(
        documentFixture({ status: 'complete' }),
      );

      await service.seal(AI, ORG, { force: true });
      expect(db.annexIvDocument.update).not.toHaveBeenCalled();
    });

    it('seals with the cached BOM when regeneration fails', async () => {
      // The sections are the legal artifact; a BOM failure must not block a
      // provider from capturing a point in time.
      (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue(
        documentFixture({ aiBomJson: { '@context': 'cached' } }),
      );
      jest
        .spyOn(service, 'generateAndCacheAiBom')
        .mockRejectedValue(new Error('bom generator exploded'));

      const { version } = await service.seal(AI, ORG);

      expect(version.versionNumber).toBe(1);
      const { data } = (db.annexIvDocumentVersion.create as jest.Mock).mock.calls[0][0];
      expect(data.aiBomJson).toEqual({ '@context': 'cached' });
    });

    it('retries version allocation when two seals race', async () => {
      // The unique index on (documentId, versionNumber) is what guarantees
      // monotonicity; the retry turns the collision into a success.
      const uniqueViolation = Object.assign(new Error('unique'), { code: 'P2002' });
      (db.annexIvDocumentVersion.create as jest.Mock)
        .mockRejectedValueOnce(uniqueViolation)
        .mockImplementationOnce(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'axivv_2', ...data }),
        );
      (db.annexIvDocumentVersion.findFirst as jest.Mock)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ versionNumber: 4 });

      const { version } = await service.seal(AI, ORG);
      expect(version.versionNumber).toBe(5);
      expect(db.annexIvDocumentVersion.create).toHaveBeenCalledTimes(2);
    });

    it('propagates a non-unique-constraint database error', async () => {
      (db.annexIvDocumentVersion.create as jest.Mock).mockRejectedValue(
        new Error('connection reset'),
      );
      await expect(service.seal(AI, ORG)).rejects.toThrow('connection reset');
    });
  });

  describe('entitlement gate', () => {
    // The registry, classification, the change ledger and hand-editing the
    // document stay free — a provider must be able to see they have a problem.
    // Keeping the file true is the billable part.
    it('refuses to seal without the ai-act module', async () => {
      (hasModule as jest.Mock).mockResolvedValueOnce(false);
      await expect(service.seal(AI, ORG)).rejects.toThrow(ForbiddenException);
      expect(db.annexIvDocumentVersion.create).not.toHaveBeenCalled();
    });

    it('refuses to list versions without the module', async () => {
      (hasModule as jest.Mock).mockResolvedValueOnce(false);
      await expect(service.listVersions(AI, ORG)).rejects.toThrow(ForbiddenException);
    });

    it('checks the gate against the calling organization', async () => {
      (hasModule as jest.Mock).mockResolvedValueOnce(false);
      await expect(service.seal(AI, ORG)).rejects.toThrow();
      expect(hasModule).toHaveBeenCalledWith(expect.anything(), ORG, 'ai-act');
    });
  });

  describe('getVersion', () => {
    it('confirms integrity for an untampered version', async () => {
      const sections = extractSections(documentFixture());
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue({
        id: 'axivv_1',
        versionNumber: 1,
        sections,
        aiBomJson: null,
        contentHash: computeContentHash(sections, null),
      });

      const result = await service.getVersion(AI, ORG, 1);
      expect(result.integrity.valid).toBe(true);
    });

    it('flags a version that was modified after sealing', async () => {
      const sections = extractSections(documentFixture());
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue({
        id: 'axivv_1',
        versionNumber: 1,
        sections: { ...sections, generalDescription: { systemName: 'TAMPERED' } },
        aiBomJson: null,
        contentHash: computeContentHash(sections, null),
      });

      const result = await service.getVersion(AI, ORG, 1);
      expect(result.integrity.valid).toBe(false);
      expect(result.integrity.actualHash).not.toBe(result.integrity.expectedHash);
    });

    it('404s for a version that does not exist', async () => {
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getVersion(AI, ORG, 99)).rejects.toThrow(NotFoundException);
    });

    it('scopes the lookup to the calling organization', async () => {
      (db.annexIvDocumentVersion.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.getVersion(AI, ORG, 1)).rejects.toThrow(NotFoundException);

      const where = (db.annexIvDocumentVersion.findFirst as jest.Mock).mock.calls[0][0].where;
      expect(where.organizationId).toBe(ORG);
      expect(where.documentId).toBe(DOC);
    });
  });

  describe('listVersions', () => {
    it('returns metadata newest first without the snapshots', async () => {
      (db.annexIvDocumentVersion.findMany as jest.Mock).mockResolvedValue([]);
      await service.listVersions(AI, ORG);

      const arg = (db.annexIvDocumentVersion.findMany as jest.Mock).mock.calls[0][0];
      expect(arg.orderBy).toEqual({ versionNumber: 'desc' });
      expect(arg.select.sections).toBeUndefined();
      expect(arg.select.contentHash).toBe(true);
    });
  });
});
