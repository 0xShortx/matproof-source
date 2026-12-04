import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign as cryptoSign,
  verify as cryptoVerify,
  type KeyObject,
} from 'node:crypto';
import { db, SignatureEntityType } from '@matproof/db';

/**
 * Ed25519 detached signatures over the SHA-256 of a canonical artefact.
 * Private key from env SIGNING_PRIVATE_KEY (PEM); public key from
 * SIGNING_PUBLIC_KEY (or derived from the private key). Generate with:
 *   openssl genpkey -algorithm ed25519 -out priv.pem
 *   openssl pkey -in priv.pem -pubout -out pub.pem
 */
@Injectable()
export class SignaturesService {
  private privateKey: KeyObject | null = null;
  private publicKey: KeyObject | null = null;

  private loadKeys() {
    if (this.privateKey && this.publicKey) return;
    const privPem = process.env.SIGNING_PRIVATE_KEY;
    if (!privPem) {
      throw new ServiceUnavailableException(
        'Signing key not configured (SIGNING_PRIVATE_KEY)',
      );
    }
    this.privateKey = createPrivateKey(privPem.replace(/\\n/g, '\n'));
    const pubPem = process.env.SIGNING_PUBLIC_KEY;
    this.publicKey = pubPem
      ? createPublicKey(pubPem.replace(/\\n/g, '\n'))
      : createPublicKey(this.privateKey);
  }

  /** Deterministic JSON: object keys sorted recursively. */
  private canonicalize(value: unknown): string {
    const seen = new WeakSet();
    const norm = (v: unknown): unknown => {
      if (v === null || typeof v !== 'object') return v;
      if (seen.has(v as object)) throw new BadRequestException('Cyclic content');
      seen.add(v as object);
      if (Array.isArray(v)) return v.map(norm);
      return Object.keys(v as Record<string, unknown>)
        .sort()
        .reduce<Record<string, unknown>>((acc, k) => {
          acc[k] = norm((v as Record<string, unknown>)[k]);
          return acc;
        }, {});
    };
    return JSON.stringify(norm(value));
  }

  hashContent(content: unknown): string {
    const canonical =
      typeof content === 'string' ? content : this.canonicalize(content);
    return createHash('sha256').update(canonical).digest('hex');
  }

  private signHash(payloadHashHex: string): string {
    this.loadKeys();
    // Ed25519: algorithm arg must be null; data is the message (the hash bytes).
    return cryptoSign(
      null,
      Buffer.from(payloadHashHex, 'hex'),
      this.privateKey as KeyObject,
    ).toString('base64');
  }

  private verifyHash(payloadHashHex: string, signatureB64: string): boolean {
    this.loadKeys();
    try {
      return cryptoVerify(
        null,
        Buffer.from(payloadHashHex, 'hex'),
        this.publicKey as KeyObject,
        Buffer.from(signatureB64, 'base64'),
      );
    } catch {
      return false;
    }
  }

  getPublicKeyPem(): string {
    this.loadKeys();
    return (this.publicKey as KeyObject)
      .export({ type: 'spki', format: 'pem' })
      .toString();
  }

  private async ensureEntityInOrg(
    entityType: SignatureEntityType,
    entityId: string,
    organizationId: string,
  ) {
    const own = (orgId: string | null | undefined) => {
      if (orgId !== organizationId) {
        throw new NotFoundException('Entity not found in this organization');
      }
    };
    switch (entityType) {
      case SignatureEntityType.evidence_submission: {
        const r = await db.evidenceSubmission.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      case SignatureEntityType.policy: {
        const r = await db.policy.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      case SignatureEntityType.fria: {
        const r = await db.fria.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      case SignatureEntityType.control_test: {
        const r = await db.controlTest.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      case SignatureEntityType.ai_declaration: {
        const r = await db.aiConformityAssessment.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      case SignatureEntityType.audit_report: {
        const r = await db.auditReport.findUnique({
          where: { id: entityId },
          select: { organizationId: true },
        });
        return own(r?.organizationId);
      }
      default:
        throw new BadRequestException('Unsupported entity type');
    }
  }

  async create(params: {
    organizationId: string;
    memberId: string | undefined;
    entityType: SignatureEntityType;
    entityId: string;
    content: unknown;
  }) {
    if (!params.memberId) {
      throw new BadRequestException('No acting member resolved to sign');
    }
    await this.ensureEntityInOrg(
      params.entityType,
      params.entityId,
      params.organizationId,
    );
    const payloadHash = this.hashContent(params.content);
    const signature = this.signHash(payloadHash);
    return db.signature.create({
      data: {
        organizationId: params.organizationId,
        memberId: params.memberId,
        entityType: params.entityType,
        entityId: params.entityId,
        payloadHash,
        signature,
        algorithm: 'ed25519',
      },
      include: { member: { select: { user: { select: { name: true, email: true } } } } },
    });
  }

  async listForEntity(
    organizationId: string,
    entityType: SignatureEntityType,
    entityId: string,
  ) {
    return db.signature.findMany({
      where: { organizationId, entityType, entityId },
      include: { member: { select: { user: { select: { name: true, email: true } } } } },
      orderBy: { signedAt: 'desc' },
    });
  }

  async verify(id: string, organizationId: string, content?: unknown) {
    const sig = await db.signature.findUnique({ where: { id } });
    if (!sig || sig.organizationId !== organizationId) {
      throw new NotFoundException('Signature not found');
    }
    const signatureValid = this.verifyHash(sig.payloadHash, sig.signature);
    const hashMatches =
      content === undefined
        ? undefined
        : this.hashContent(content) === sig.payloadHash;
    return {
      id: sig.id,
      signatureValid,
      hashMatches,
      payloadHash: sig.payloadHash,
      algorithm: sig.algorithm,
      signedAt: sig.signedAt,
    };
  }
}
