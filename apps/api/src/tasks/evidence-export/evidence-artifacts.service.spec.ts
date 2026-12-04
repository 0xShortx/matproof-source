jest.mock('@matproof/db', () => ({
  db: {
    attachment: { findMany: jest.fn(), count: jest.fn() },
    policy: { findMany: jest.fn(), count: jest.fn() },
    evidenceSubmission: { findMany: jest.fn(), count: jest.fn() },
  },
}));

import { createHash } from 'node:crypto';
import { db } from '@matproof/db';
import { BundleBuilder } from '../../evidence-bundles/bundle-builder';
import { EvidenceArtifactsService } from './evidence-artifacts.service';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;
const sha = (s: string) => createHash('sha256').update(s).digest('hex');

const ORG = 'org_1';

function attachment(overrides: Record<string, unknown> = {}) {
  return {
    id: 'att_1',
    name: 'Access Review Q2.pdf',
    url: 'org_1/attachments/task/tsk_1/1-abc-access-review.pdf',
    entityType: 'task',
    entityId: 'tsk_1',
    sha256Hash: sha('contents'),
    ...overrides,
  };
}

describe('EvidenceArtifactsService', () => {
  let service: EvidenceArtifactsService;
  let builder: BundleBuilder;
  let getObjectBuffer: jest.Mock;
  let renderPoliciesPdfBuffer: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    anyDb.attachment.findMany.mockResolvedValue([]);
    anyDb.policy.findMany.mockResolvedValue([]);
    anyDb.evidenceSubmission.findMany.mockResolvedValue([]);
    anyDb.attachment.count.mockResolvedValue(0);
    anyDb.policy.count.mockResolvedValue(0);
    anyDb.evidenceSubmission.count.mockResolvedValue(0);

    getObjectBuffer = jest.fn().mockResolvedValue(Buffer.from('contents'));
    renderPoliciesPdfBuffer = jest.fn().mockReturnValue(Buffer.from('%PDF'));

    service = new EvidenceArtifactsService(
      { getObjectBuffer } as never,
      { renderPoliciesPdfBuffer } as never,
    );
    builder = new BundleBuilder();
  });

  afterEach(async () => {
    await builder.dispose();
  });

  describe('hasArtifacts', () => {
    it('is false when the organisation has uploaded nothing', async () => {
      expect(await service.hasArtifacts(ORG)).toBe(false);
    });

    it.each([
      ['attachment', 'attachment'],
      ['policy', 'policy'],
      ['evidenceSubmission', 'evidenceSubmission'],
    ])('is true when only a %s exists', async (_label, model) => {
      anyDb[model].count.mockResolvedValue(1);

      expect(await service.hasArtifacts(ORG)).toBe(true);
    });
  });

  describe('attachment integrity', () => {
    it('marks a file whose hash still matches as verified', async () => {
      anyDb.attachment.findMany.mockResolvedValue([attachment()]);

      const result = await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize(finalizeArgs());

      expect(result.attachmentCount).toBe(1);
      expect(built.manifest.files[0].integrity).toBe('verified');
      expect(built.manifest.scope.integrityWarnings).toEqual([]);
    });

    it('marks a pre-hashing upload as unhashed rather than verified', async () => {
      anyDb.attachment.findMany.mockResolvedValue([
        attachment({ sha256Hash: null }),
      ]);

      await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize(finalizeArgs());

      // Claiming "verified" for a file we never hashed would be a lie.
      expect(built.manifest.files[0].integrity).toBe('unhashed');
    });

    it('keeps a mismatched file in the bundle and flags it', async () => {
      anyDb.attachment.findMany.mockResolvedValue([
        attachment({ sha256Hash: sha('something else') }),
      ]);

      const result = await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize({
        ...finalizeArgs(),
        scope: { ...finalizeArgs().scope, integrityWarnings: result.warnings },
      });

      // Dropping it would hide the substitution the hash exists to catch.
      expect(result.attachmentCount).toBe(1);
      expect(built.manifest.files[0].integrity).toBe('mismatch');
      expect(builder.integrityWarnings).toHaveLength(1);
    });

    it('names a file storage could not return instead of skipping it quietly', async () => {
      anyDb.attachment.findMany.mockResolvedValue([attachment()]);
      getObjectBuffer.mockRejectedValue(new Error('NoSuchKey'));

      const result = await service.collect(builder, ORG, 'Acme');

      expect(result.attachmentCount).toBe(0);
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('not retrievable');
    });

    it('keeps the original file extension', async () => {
      anyDb.attachment.findMany.mockResolvedValue([attachment()]);

      await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize(finalizeArgs());

      expect(built.manifest.files[0].path).toMatch(/\.pdf$/);
    });

    it('separates two files whose names sanitize identically', async () => {
      anyDb.attachment.findMany.mockResolvedValue([
        attachment({ id: 'att_1', name: 'Report (final).pdf' }),
        attachment({ id: 'att_2', name: 'report final.pdf' }),
      ]);

      const result = await service.collect(builder, ORG, 'Acme');

      // A duplicate path would make the bundle unverifiable.
      expect(result.attachmentCount).toBe(2);
      expect(result.warnings).toEqual([]);
    });
  });

  describe('policies', () => {
    it('renders only published policies', async () => {
      anyDb.policy.findMany.mockResolvedValue([
        { id: 'pol_1', name: 'Access Control', content: [], lastPublishedAt: null },
      ]);

      const result = await service.collect(builder, ORG, 'Acme');

      expect(result.policyCount).toBe(1);
      expect(anyDb.policy.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'published' }),
        }),
      );
    });

    it('records a render failure instead of failing the whole export', async () => {
      anyDb.policy.findMany.mockResolvedValue([
        { id: 'pol_1', name: 'Access Control', content: [], lastPublishedAt: null },
      ]);
      renderPoliciesPdfBuffer.mockImplementation(() => {
        throw new Error('bad content node');
      });

      const result = await service.collect(builder, ORG, 'Acme');

      expect(result.policyCount).toBe(0);
      expect(result.warnings[0]).toContain('render failed');
    });

    it('gives the policy PDF a content digest that ignores render time', async () => {
      anyDb.policy.findMany.mockResolvedValue([
        {
          id: 'pol_1',
          name: 'Access Control',
          content: [],
          lastPublishedAt: new Date('2026-01-01T00:00:00.000Z'),
        },
      ]);

      await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize(finalizeArgs());
      const pdf = built.manifest.files.find(
        (f) => f.path === 'reports/policies.pdf',
      );

      // The bytes carry a timestamp; the content digest must not.
      expect(pdf?.contentSha256).toBeDefined();
      expect(pdf?.contentSha256).not.toBe(pdf?.sha256);
    });
  });

  describe('submissions', () => {
    it('writes one JSON file per submission', async () => {
      anyDb.evidenceSubmission.findMany.mockResolvedValue([
        { id: 'es_1', formType: 'meeting', status: 'approved', data: { a: 1 } },
        { id: 'es_2', formType: 'meeting', status: 'pending', data: { b: 2 } },
      ]);

      const result = await service.collect(builder, ORG, 'Acme');
      const built = await builder.finalize(finalizeArgs());

      expect(result.submissionCount).toBe(2);
      expect(built.manifest.files.map((f) => f.path)).toEqual(
        expect.arrayContaining([
          'data/submissions/es_1.json',
          'data/submissions/es_2.json',
        ]),
      );
    });
  });
});

function finalizeArgs() {
  return {
    bundleId: 'eb_test',
    createdAt: new Date('2026-08-13T09:00:00.000Z'),
    organization: { id: ORG, name: 'Acme GmbH' },
    scope: {
      kind: 'organization' as const,
      taskCount: 0,
      automationCount: 0,
      redacted: false,
      heldRuns: 0,
    },
  };
}
