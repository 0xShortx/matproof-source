import { generateKeyPairSync } from 'node:crypto';
import { NotFoundException } from '@nestjs/common';

jest.mock('@matproof/db', () => ({
  SignatureEntityType: {
    evidence_submission: 'evidence_submission',
    policy: 'policy',
    fria: 'fria',
    ai_declaration: 'ai_declaration',
    control_test: 'control_test',
    audit_report: 'audit_report',
  },
  db: {
    evidenceSubmission: { findUnique: jest.fn() },
    signature: { create: jest.fn(), findUnique: jest.fn(), findMany: jest.fn() },
  },
}));

import { db, SignatureEntityType } from '@matproof/db';
import { SignaturesService } from './signatures.service';

const anyDb = db as unknown as Record<string, Record<string, jest.Mock>>;
const ORG = 'org_a';
const MEM = 'mem_1';

describe('SignaturesService', () => {
  let svc: SignaturesService;

  beforeAll(() => {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    process.env.SIGNING_PRIVATE_KEY = privateKey
      .export({ type: 'pkcs8', format: 'pem' })
      .toString();
    process.env.SIGNING_PUBLIC_KEY = publicKey
      .export({ type: 'spki', format: 'pem' })
      .toString();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    svc = new SignaturesService();
  });

  it('hashes content canonically (key order independent)', () => {
    expect(svc.hashContent({ a: 1, b: 2 })).toBe(svc.hashContent({ b: 2, a: 1 }));
  });

  it('signs and verifies a roundtrip', async () => {
    anyDb.evidenceSubmission.findUnique.mockResolvedValue({ organizationId: ORG });
    anyDb.signature.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'sig_1', ...data }),
    );
    const sig = await svc.create({
      organizationId: ORG,
      memberId: MEM,
      entityType: SignatureEntityType.evidence_submission,
      entityId: 'evs_1',
      content: { approved: true, by: MEM },
    });

    anyDb.signature.findUnique.mockResolvedValue({ ...sig, organizationId: ORG });
    const ok = await svc.verify('sig_1', ORG, { by: MEM, approved: true });
    expect(ok.signatureValid).toBe(true);
    expect(ok.hashMatches).toBe(true);
  });

  it('detects tampered content (hash mismatch)', async () => {
    anyDb.evidenceSubmission.findUnique.mockResolvedValue({ organizationId: ORG });
    anyDb.signature.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'sig_2', ...data }),
    );
    const sig = await svc.create({
      organizationId: ORG,
      memberId: MEM,
      entityType: SignatureEntityType.evidence_submission,
      entityId: 'evs_1',
      content: { approved: true },
    });
    anyDb.signature.findUnique.mockResolvedValue({ ...sig, organizationId: ORG });
    const res = await svc.verify('sig_2', ORG, { approved: false });
    expect(res.signatureValid).toBe(true); // signature itself intact
    expect(res.hashMatches).toBe(false); // but content changed
  });

  it('detects a forged signature', async () => {
    anyDb.signature.findUnique.mockResolvedValue({
      id: 'sig_3',
      organizationId: ORG,
      payloadHash: 'a'.repeat(64),
      signature: Buffer.from('not-a-real-signature').toString('base64'),
      algorithm: 'ed25519',
      signedAt: new Date(),
    });
    const res = await svc.verify('sig_3', ORG);
    expect(res.signatureValid).toBe(false);
  });

  it('rejects cross-org entities', async () => {
    anyDb.evidenceSubmission.findUnique.mockResolvedValue({ organizationId: 'org_other' });
    await expect(
      svc.create({
        organizationId: ORG,
        memberId: MEM,
        entityType: SignatureEntityType.evidence_submission,
        entityId: 'evs_x',
        content: {},
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
