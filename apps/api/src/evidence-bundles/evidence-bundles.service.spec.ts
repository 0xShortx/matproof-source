jest.mock('@matproof/db', () => ({
  db: {
    evidenceBundle: { create: jest.fn(), findUnique: jest.fn() },
  },
}));

import { db } from '@matproof/db';
import { EvidenceBundlesService } from './evidence-bundles.service';
import type { BundleManifest, BundleSignature } from './bundle-manifest.types';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;

const DIGEST = `sha256:${'a'.repeat(64)}`;

function manifest(overrides: Partial<BundleManifest> = {}): BundleManifest {
  return {
    format: 'sealed-evidence-bundle',
    formatVersion: 1,
    spec: 'https://matproof.com/spec/sealed-evidence-bundle',
    bundleId: 'eb_1',
    createdAt: '2026-08-13T09:00:00.000Z',
    generator: { product: 'Matproof', version: 'abc123' },
    organization: { id: 'org_1', name: 'Acme GmbH' },
    scope: {
      kind: 'organization',
      taskCount: 3,
      automationCount: 5,
      fileCount: 9,
      totalBytes: 4096,
      redacted: true,
      heldRuns: 2,
      integrityWarnings: [],
    },
    files: [],
    bundleDigest: DIGEST,
    ...overrides,
  };
}

const signature: BundleSignature = {
  alg: 'ed25519',
  keyId: 'mp-2026-08',
  bundleDigest: DIGEST,
  signature: 'c2ln',
  signedAt: '2026-08-13T09:00:00.000Z',
  publicKeyUrl: 'https://api.matproof.com/.well-known/matproof-evidence-keys.json',
};

function foundBundle(overrides: Record<string, unknown> = {}) {
  return {
    createdAt: new Date('2026-08-13T09:00:00.000Z'),
    formatVersion: 1,
    scopeKind: 'organization',
    fileCount: 9,
    revokedAt: null,
    revokedReason: null,
    keyId: 'mp-2026-08',
    organization: { name: 'Acme GmbH', trust: [] },
    ...overrides,
  };
}

describe('EvidenceBundlesService', () => {
  let service: EvidenceBundlesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new EvidenceBundlesService();
  });

  describe('record', () => {
    it('stores the digest, counts and signature', async () => {
      await service.record({ manifest: manifest(), signature });

      expect(anyDb.evidenceBundle.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          bundleDigest: DIGEST,
          scopeKind: 'organization',
          fileCount: 9,
          totalBytes: BigInt(4096),
          heldRuns: 2,
          keyId: 'mp-2026-08',
          organizationId: 'org_1',
        }),
      });
    });

    it('stores a null signature when signing was not configured', async () => {
      await service.record({ manifest: manifest(), signature: null });

      expect(anyDb.evidenceBundle.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ signature: null, keyId: null }),
      });
    });

    it('never fails the export when the row cannot be written', async () => {
      anyDb.evidenceBundle.create.mockRejectedValueOnce(new Error('db down'));

      await expect(
        service.record({ manifest: manifest(), signature }),
      ).resolves.toBeUndefined();
    });
  });

  describe('verifyByDigest', () => {
    it('reports an unknown digest as not issued, with nothing else', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(null);

      expect(await service.verifyByDigest(DIGEST)).toEqual({ issued: false });
    });

    it('confirms a bundle we issued', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(foundBundle());

      const result = await service.verifyByDigest(DIGEST);

      expect(result.issued).toBe(true);
      expect(result.issuedAt).toBe('2026-08-13T09:00:00.000Z');
      expect(result.fileCount).toBe(9);
      expect(result.revoked).toBe(false);
    });

    it('withholds the organisation name by default', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(foundBundle());

      const result = await service.verifyByDigest(DIGEST);

      // This endpoint is unauthenticated. Returning the name for any customer
      // would make it an oracle for our customer list.
      expect(result.organizationName).toBeUndefined();
    });

    it('returns the organisation name only for a published trust portal', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(
        foundBundle({
          organization: { name: 'Acme GmbH', trust: [{ status: 'published' }] },
        }),
      );

      const result = await service.verifyByDigest(DIGEST);

      expect(result.organizationName).toBe('Acme GmbH');
    });

    it('keeps the name hidden while the trust portal is still a draft', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(
        foundBundle({
          organization: { name: 'Acme GmbH', trust: [{ status: 'draft' }] },
        }),
      );

      expect(
        (await service.verifyByDigest(DIGEST)).organizationName,
      ).toBeUndefined();
    });

    it('reports a revoked bundle with its reason', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(
        foundBundle({
          revokedAt: new Date('2026-08-14T00:00:00.000Z'),
          revokedReason: 'superseded by a corrected export',
        }),
      );

      const result = await service.verifyByDigest(DIGEST);

      expect(result.revoked).toBe(true);
      expect(result.revokedAt).toBe('2026-08-14T00:00:00.000Z');
      expect(result.revokedReason).toBe('superseded by a corrected export');
    });

    it('looks the digest up exactly, so it cannot be used to enumerate', async () => {
      anyDb.evidenceBundle.findUnique.mockResolvedValueOnce(null);

      await service.verifyByDigest(DIGEST);

      expect(anyDb.evidenceBundle.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { bundleDigest: DIGEST } }),
      );
    });
  });
});
