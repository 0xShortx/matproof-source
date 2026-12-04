import {
  createPrivateKey,
  createPublicKey,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import type {
  BundleSignature,
  SigningKeyEntry,
} from './bundle-manifest.types';

/**
 * Signs the digest of a Sealed Evidence Bundle with our own Ed25519 key.
 *
 * We deliberately do not use Sigstore. Its keyless flow records every signature
 * in Rekor, a public transparency log operated outside the EU, which conflicts
 * with the data residency position Matproof sells on. Here the private key
 * stays in the API container, the public key is published at a stable URL, and
 * nothing about a customer's evidence leaves our infrastructure.
 *
 * This is an issuer signature. It is not a qualified electronic signature and
 * not a qualified timestamp under eIDAS. Matproof is not a trust service
 * provider. Never describe it as one.
 *
 * Signing is optional. Without a configured key the export still succeeds and
 * simply omits `signature.json`, so local and staging environments work
 * unchanged.
 */
@Injectable()
export class BundleSignerService {
  private readonly logger = new Logger(BundleSignerService.name);
  private readonly privateKey: KeyObject | null;
  private readonly activeKeyId: string;
  private readonly historicalKeys: SigningKeyEntry[];

  constructor() {
    this.activeKeyId = process.env.EVIDENCE_SIGNING_KEY_ID ?? 'unconfigured';
    this.privateKey = this.loadPrivateKey();
    this.historicalKeys = this.loadHistoricalKeys();

    if (!this.privateKey) {
      this.logger.warn(
        'EVIDENCE_SIGNING_KEY_ED25519_B64 is not set. Evidence bundles will be exported without a signature.',
      );
    }
  }

  get isEnabled(): boolean {
    return this.privateKey !== null;
  }

  /** The URL an auditor fetches to resolve `keyId` to a public key. */
  get publicKeyUrl(): string {
    const base = process.env.API_PUBLIC_URL ?? 'https://api.matproof.com';
    return `${base.replace(/\/+$/, '')}/.well-known/matproof-evidence-keys.json`;
  }

  signDigest(bundleDigest: string, signedAt: Date): BundleSignature | null {
    if (!this.privateKey) {
      return null;
    }

    // Ed25519 hashes internally, so the algorithm argument must be null.
    const signature = sign(
      null,
      Buffer.from(bundleDigest, 'utf-8'),
      this.privateKey,
    );

    return {
      alg: 'ed25519',
      keyId: this.activeKeyId,
      bundleDigest,
      signature: signature.toString('base64'),
      signedAt: signedAt.toISOString(),
      publicKeyUrl: this.publicKeyUrl,
    };
  }

  /**
   * Public keys, newest first. Revoked and expired keys stay in the list
   * forever: removing one would make every bundle it signed unverifiable.
   */
  listPublicKeys(): SigningKeyEntry[] {
    const keys = [...this.historicalKeys];

    if (this.privateKey && !keys.some((k) => k.keyId === this.activeKeyId)) {
      keys.unshift({
        keyId: this.activeKeyId,
        alg: 'ed25519',
        publicKey: createPublicKey(this.privateKey)
          .export({ format: 'der', type: 'spki' })
          .toString('base64'),
        validFrom:
          process.env.EVIDENCE_SIGNING_KEY_VALID_FROM ??
          '1970-01-01T00:00:00.000Z',
        validUntil: null,
        revokedAt: null,
      });
    }

    return keys;
  }

  /** Used by the tests and by the verify endpoint's self-check. */
  verifySignature(signature: BundleSignature): boolean {
    const key = this.listPublicKeys().find(
      (k) => k.keyId === signature.keyId && !k.revokedAt,
    );
    if (!key) {
      return false;
    }

    try {
      return verify(
        null,
        Buffer.from(signature.bundleDigest, 'utf-8'),
        createPublicKey({
          key: Buffer.from(key.publicKey, 'base64'),
          format: 'der',
          type: 'spki',
        }),
        Buffer.from(signature.signature, 'base64'),
      );
    } catch (error) {
      this.logger.warn(`Signature verification failed: ${error}`);
      return false;
    }
  }

  private loadPrivateKey(): KeyObject | null {
    const raw = process.env.EVIDENCE_SIGNING_KEY_ED25519_B64;
    if (!raw) {
      return null;
    }

    try {
      const key = createPrivateKey({
        key: Buffer.from(raw, 'base64'),
        format: 'der',
        type: 'pkcs8',
      });

      if (key.asymmetricKeyType !== 'ed25519') {
        // Fail loud rather than sign with the wrong algorithm: a signature the
        // published spec cannot describe is worse than no signature at all.
        this.logger.error(
          `Evidence signing key must be ed25519, got ${key.asymmetricKeyType}. Signing disabled.`,
        );
        return null;
      }

      return key;
    } catch (error) {
      this.logger.error(`Could not load evidence signing key: ${error}`);
      return null;
    }
  }

  private loadHistoricalKeys(): SigningKeyEntry[] {
    const raw = process.env.EVIDENCE_SIGNING_KEYS_JSON;
    if (!raw) {
      return [];
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SigningKeyEntry[]) : [];
    } catch (error) {
      this.logger.error(`Could not parse EVIDENCE_SIGNING_KEYS_JSON: ${error}`);
      return [];
    }
  }
}
