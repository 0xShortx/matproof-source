import { BadRequestException, NotFoundException } from '@nestjs/common';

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
    annexIvDocument: { findUnique: jest.fn(), create: jest.fn(), update: jest.fn() },
    annexIvConnectorConfig: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      upsert: jest.fn(),
      delete: jest.fn(),
    },
  },
}));

import { db } from '@matproof/db';
import { AnnexIvService } from './annex-iv.service';

// PDF rendering has its own suite (version-pdf.spec.ts); here the attachments
// service only needs to satisfy constructor injection.
const attachmentsStub = () =>
  ({ uploadToS3: jest.fn().mockResolvedValue('org/attachments/x.pdf') }) as unknown as
    import('../attachments/attachments.service').AttachmentsService;
import { GithubConnector } from './connectors/github.connector';
import { HuggingFaceConnector } from './connectors/huggingface.connector';
import { MlflowConnector } from './connectors/mlflow.connector';
import { AnnexIvConnectorSourceDto } from './dto/upsert-connector-config.dto';
import { decryptConnectorCredential } from './connector-credentials';

const ORG = 'org_aaa';
const AI = 'ais_1';

describe('AnnexIvService — connector configs', () => {
  let service: AnnexIvService;
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.ENCRYPTION_KEY = 'test-encryption-key-for-specs';

    service = new AnnexIvService(
      {} as HuggingFaceConnector,
      {} as MlflowConnector,
      {} as GithubConnector,
      attachmentsStub(),
    );

    (db.aiSystem.findFirst as jest.Mock).mockResolvedValue({ id: AI, name: 'Screener' });
    (db.annexIvDocument.findUnique as jest.Mock).mockResolvedValue({
      id: 'axiv_1',
      aiSystemId: AI,
      organizationId: ORG,
      status: 'draft',
    });
    (db.annexIvConnectorConfig.findUnique as jest.Mock).mockResolvedValue(null);
    (db.annexIvConnectorConfig.upsert as jest.Mock).mockImplementation(
      ({ create, update }: { create?: object; update?: object }) =>
        Promise.resolve({ id: 'axivc_1', source: 'github', ...(create ?? update) }),
    );
  });

  afterAll(() => {
    if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalKey;
  });

  describe('upsertConnectorConfig', () => {
    it('encrypts the credential before storing it', async () => {
      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.github,
        entityId: 'acme/screener',
        credential: 'ghp_secret',
      });

      const { create } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(JSON.stringify(create.encryptedCredential)).not.toContain('ghp_secret');
      await expect(decryptConnectorCredential(create.encryptedCredential)).resolves.toBe(
        'ghp_secret',
      );
    });

    it('never returns the credential', async () => {
      const result = await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.github,
        entityId: 'acme/screener',
        credential: 'ghp_secret',
      });

      expect(result).not.toHaveProperty('encryptedCredential');
      expect(result.hasCredential).toBe(true);
    });

    it('leaves a stored credential alone when the field is omitted', async () => {
      // A settings form is never shown the secret, so it cannot round-trip it.
      const stored = { encrypted: 'x', iv: 'y', tag: 'z', salt: 'w' };
      (db.annexIvConnectorConfig.findUnique as jest.Mock).mockResolvedValue({
        id: 'axivc_1',
        entityId: 'acme/screener',
        encryptedCredential: stored,
      });

      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.github,
        entityId: 'acme/screener',
      });

      const { update } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(update.encryptedCredential).toEqual(stored);
    });

    it('clears the credential on an empty string', async () => {
      (db.annexIvConnectorConfig.findUnique as jest.Mock).mockResolvedValue({
        id: 'axivc_1',
        entityId: 'acme/screener',
        encryptedCredential: { encrypted: 'x', iv: 'y', tag: 'z', salt: 'w' },
      });

      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.github,
        entityId: 'acme/screener',
        credential: '',
      });

      const { update } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(update.encryptedCredential).toBeNull();
    });

    it('queues a new config to sync on the next run', async () => {
      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.huggingface,
        entityId: 'acme/screener',
      });

      const { create } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(create.nextSyncAt).toBeNull();
      expect(create.syncIntervalHours).toBe(168);
    });

    it('resets backoff when the connector is re-pointed', async () => {
      (db.annexIvConnectorConfig.findUnique as jest.Mock).mockResolvedValue({
        id: 'axivc_1',
        entityId: 'acme/old-model',
        encryptedCredential: null,
        consecutiveFailures: 4,
      });

      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.huggingface,
        entityId: 'acme/new-model',
      });

      const { update } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(update.nextSyncAt).toBeNull();
      expect(update.consecutiveFailures).toBe(0);
      expect(update.lastSyncError).toBeNull();
    });

    it('does not reset backoff when only the interval changes', async () => {
      (db.annexIvConnectorConfig.findUnique as jest.Mock).mockResolvedValue({
        id: 'axivc_1',
        entityId: 'acme/screener',
        encryptedCredential: null,
        consecutiveFailures: 4,
      });

      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.huggingface,
        entityId: 'acme/screener',
        syncIntervalHours: 24,
      });

      const { update } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(update.consecutiveFailures).toBeUndefined();
      expect(update.syncIntervalHours).toBe(24);
    });

    it('requires a serverUrl for MLflow', async () => {
      await expect(
        service.upsertConnectorConfig(AI, ORG, {
          source: AnnexIvConnectorSourceDto.mlflow,
          entityId: 'fraud-detector/3',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('stores the MLflow serverUrl as a non-secret setting', async () => {
      await service.upsertConnectorConfig(AI, ORG, {
        source: AnnexIvConnectorSourceDto.mlflow,
        entityId: 'fraud-detector/3',
        serverUrl: 'https://mlflow.internal.acme.com',
        credential: 'bearer-token',
      });

      const { create } = (db.annexIvConnectorConfig.upsert as jest.Mock).mock.calls[0][0];
      expect(create.settings).toEqual({ serverUrl: 'https://mlflow.internal.acme.com' });
    });
  });

  describe('listConnectorConfigs', () => {
    it('redacts credentials and reports presence instead', async () => {
      (db.annexIvConnectorConfig.findMany as jest.Mock).mockResolvedValue([
        { id: 'a', source: 'github', encryptedCredential: { encrypted: 'x' } },
        { id: 'b', source: 'huggingface', encryptedCredential: null },
      ]);

      const configs = await service.listConnectorConfigs(AI, ORG);

      expect(configs[0]).not.toHaveProperty('encryptedCredential');
      expect(configs[0].hasCredential).toBe(true);
      expect(configs[1].hasCredential).toBe(false);
    });
  });

  describe('deleteConnectorConfig', () => {
    it('404s when there is no config for that source', async () => {
      (db.annexIvConnectorConfig.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteConnectorConfig(AI, ORG, 'github')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('scopes the lookup to the calling organization', async () => {
      (db.annexIvConnectorConfig.findFirst as jest.Mock).mockResolvedValue(null);
      await expect(service.deleteConnectorConfig(AI, ORG, 'github')).rejects.toThrow();

      const { where } = (db.annexIvConnectorConfig.findFirst as jest.Mock).mock.calls[0][0];
      expect(where.organizationId).toBe(ORG);
    });

    it('deletes an existing config', async () => {
      (db.annexIvConnectorConfig.findFirst as jest.Mock).mockResolvedValue({ id: 'axivc_1' });
      (db.annexIvConnectorConfig.delete as jest.Mock).mockResolvedValue({});

      await expect(service.deleteConnectorConfig(AI, ORG, 'github')).resolves.toEqual({
        deleted: true,
        source: 'github',
      });
      expect(db.annexIvConnectorConfig.delete).toHaveBeenCalledWith({
        where: { id: 'axivc_1' },
      });
    });
  });
});
