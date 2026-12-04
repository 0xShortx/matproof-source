import { generateKeyPairSync } from 'node:crypto';
import { BundleSignerService } from './bundle-signer.service';

const SIGNED_AT = new Date('2026-08-13T09:00:00.000Z');
const DIGEST = `sha256:${'a'.repeat(64)}`;

function makeKeyPair() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  return {
    privateB64: privateKey
      .export({ format: 'der', type: 'pkcs8' })
      .toString('base64'),
    publicB64: publicKey
      .export({ format: 'der', type: 'spki' })
      .toString('base64'),
  };
}

describe('BundleSignerService', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  function withKey(overrides: Record<string, string | undefined> = {}) {
    const pair = makeKeyPair();
    process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = pair.privateB64;
    process.env.EVIDENCE_SIGNING_KEY_ID = 'mp-2026-08';
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    return { service: new BundleSignerService(), pair };
  }

  describe('without a configured key', () => {
    it('stays disabled instead of throwing, so exports still work', () => {
      delete process.env.EVIDENCE_SIGNING_KEY_ED25519_B64;
      const service = new BundleSignerService();

      expect(service.isEnabled).toBe(false);
      expect(service.signDigest(DIGEST, SIGNED_AT)).toBeNull();
      expect(service.listPublicKeys()).toEqual([]);
    });

    it('ignores an unparsable key rather than crashing the module', () => {
      process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = 'not-a-key';
      const service = new BundleSignerService();

      expect(service.isEnabled).toBe(false);
    });

    it('refuses a key of the wrong algorithm', () => {
      const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
      process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = privateKey
        .export({ format: 'der', type: 'pkcs8' })
        .toString('base64');
      const service = new BundleSignerService();

      expect(service.isEnabled).toBe(false);
    });
  });

  describe('signDigest', () => {
    it('produces a signature that verifies against the published key', () => {
      const { service } = withKey();
      const signature = service.signDigest(DIGEST, SIGNED_AT);

      expect(signature).not.toBeNull();
      expect(service.verifySignature(signature!)).toBe(true);
    });

    it('records the key id, algorithm and signing time', () => {
      const { service } = withKey();
      const signature = service.signDigest(DIGEST, SIGNED_AT)!;

      expect(signature.alg).toBe('ed25519');
      expect(signature.keyId).toBe('mp-2026-08');
      expect(signature.bundleDigest).toBe(DIGEST);
      expect(signature.signedAt).toBe('2026-08-13T09:00:00.000Z');
    });

    it('is deterministic, because Ed25519 signatures are', () => {
      const { service } = withKey();

      expect(service.signDigest(DIGEST, SIGNED_AT)!.signature).toBe(
        service.signDigest(DIGEST, SIGNED_AT)!.signature,
      );
    });

    it('rejects a signature whose digest was altered', () => {
      const { service } = withKey();
      const signature = service.signDigest(DIGEST, SIGNED_AT)!;

      expect(
        service.verifySignature({
          ...signature,
          bundleDigest: `sha256:${'b'.repeat(64)}`,
        }),
      ).toBe(false);
    });

    it('rejects a signature made by a different key', () => {
      const { service } = withKey();
      const other = makeKeyPair();
      process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = other.privateB64;
      const otherService = new BundleSignerService();
      const foreign = otherService.signDigest(DIGEST, SIGNED_AT)!;

      expect(service.verifySignature(foreign)).toBe(false);
    });

    it('rejects an unknown key id', () => {
      const { service } = withKey();
      const signature = service.signDigest(DIGEST, SIGNED_AT)!;

      expect(
        service.verifySignature({ ...signature, keyId: 'mp-1999-01' }),
      ).toBe(false);
    });
  });

  describe('listPublicKeys', () => {
    it('derives the active public key from the private key', () => {
      const { service, pair } = withKey();
      const keys = service.listPublicKeys();

      expect(keys).toHaveLength(1);
      expect(keys[0].publicKey).toBe(pair.publicB64);
      expect(keys[0].revokedAt).toBeNull();
    });

    it('keeps retired keys so old bundles stay verifiable', () => {
      const retired = makeKeyPair();
      const { service } = withKey({
        EVIDENCE_SIGNING_KEYS_JSON: JSON.stringify([
          {
            keyId: 'mp-2025-01',
            alg: 'ed25519',
            publicKey: retired.publicB64,
            validFrom: '2025-01-01T00:00:00.000Z',
            validUntil: '2026-08-01T00:00:00.000Z',
            revokedAt: null,
          },
        ]),
      });

      const keyIds = service.listPublicKeys().map((k) => k.keyId);
      expect(keyIds).toContain('mp-2025-01');
      expect(keyIds).toContain('mp-2026-08');
    });

    it('refuses to verify with a revoked key', () => {
      const revoked = makeKeyPair();
      process.env.EVIDENCE_SIGNING_KEY_ED25519_B64 = revoked.privateB64;
      process.env.EVIDENCE_SIGNING_KEY_ID = 'mp-leaked';
      const signature = new BundleSignerService().signDigest(
        DIGEST,
        SIGNED_AT,
      )!;

      const { service } = withKey({
        EVIDENCE_SIGNING_KEYS_JSON: JSON.stringify([
          {
            keyId: 'mp-leaked',
            alg: 'ed25519',
            publicKey: revoked.publicB64,
            validFrom: '2026-01-01T00:00:00.000Z',
            validUntil: null,
            revokedAt: '2026-08-12T00:00:00.000Z',
            revokedReason: 'key material exposed',
          },
        ]),
      });

      expect(service.verifySignature(signature)).toBe(false);
    });

    it('survives malformed EVIDENCE_SIGNING_KEYS_JSON', () => {
      const { service } = withKey({ EVIDENCE_SIGNING_KEYS_JSON: '{oops' });

      expect(service.listPublicKeys()).toHaveLength(1);
    });
  });
});
