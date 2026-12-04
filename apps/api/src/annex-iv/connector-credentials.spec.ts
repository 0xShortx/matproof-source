import {
  decryptConnectorCredential,
  encryptConnectorCredential,
  isEncryptedEnvelope,
} from './connector-credentials';

describe('connector credential encryption', () => {
  const originalKey = process.env.ENCRYPTION_KEY;

  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'test-encryption-key-for-specs';
  });

  afterAll(() => {
    if (originalKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = originalKey;
  });

  it('round-trips a credential', async () => {
    const envelope = encryptConnectorCredential('ghp_secret_token');
    await expect(decryptConnectorCredential(envelope)).resolves.toBe('ghp_secret_token');
  });

  it('never stores the plaintext', () => {
    const envelope = encryptConnectorCredential('ghp_secret_token');
    expect(JSON.stringify(envelope)).not.toContain('ghp_secret_token');
  });

  it('produces a different ciphertext each time for the same input', () => {
    // Per-value salt + iv: identical tokens across two systems must not be
    // correlatable by comparing stored rows.
    const a = encryptConnectorCredential('same-token');
    const b = encryptConnectorCredential('same-token');
    expect(a.encrypted).not.toBe(b.encrypted);
    expect(a.salt).not.toBe(b.salt);
    expect(a.iv).not.toBe(b.iv);
  });

  it('emits the four-field envelope', () => {
    const envelope = encryptConnectorCredential('x');
    expect(Object.keys(envelope).sort()).toEqual(['encrypted', 'iv', 'salt', 'tag']);
  });

  it('handles unicode and long values', async () => {
    const value = `token-${'ü'.repeat(500)}`;
    const envelope = encryptConnectorCredential(value);
    await expect(decryptConnectorCredential(envelope)).resolves.toBe(value);
  });

  it('returns null when there is no credential to decrypt', async () => {
    await expect(decryptConnectorCredential(null)).resolves.toBeNull();
    await expect(decryptConnectorCredential(undefined)).resolves.toBeNull();
  });

  it('throws on a malformed envelope rather than reporting "no credential"', async () => {
    // Silently treating corruption as absence would turn an auth failure into a
    // confusing 404 from the registry.
    await expect(decryptConnectorCredential({ encrypted: 'x' })).rejects.toThrow(
      /not a valid encrypted envelope/,
    );
  });

  it('rejects a tampered ciphertext via the auth tag', async () => {
    const envelope = encryptConnectorCredential('ghp_secret_token');
    const tampered = { ...envelope, encrypted: Buffer.from('evil').toString('base64') };
    await expect(decryptConnectorCredential(tampered)).rejects.toThrow();
  });

  it('cannot be decrypted with a different key', async () => {
    const envelope = encryptConnectorCredential('ghp_secret_token');
    process.env.ENCRYPTION_KEY = 'a-completely-different-key';
    await expect(decryptConnectorCredential(envelope)).rejects.toThrow();
  });

  it('fails loudly when no encryption key is configured', () => {
    delete process.env.ENCRYPTION_KEY;
    expect(() => encryptConnectorCredential('x')).toThrow(/ENCRYPTION_KEY/);
  });
});

describe('isEncryptedEnvelope', () => {
  it('accepts a well-formed envelope', () => {
    expect(isEncryptedEnvelope({ encrypted: 'a', iv: 'b', tag: 'c', salt: 'd' })).toBe(true);
  });

  it('rejects partial and non-object values', () => {
    expect(isEncryptedEnvelope({ encrypted: 'a', iv: 'b' })).toBe(false);
    expect(isEncryptedEnvelope(null)).toBe(false);
    expect(isEncryptedEnvelope('string')).toBe(false);
    expect(isEncryptedEnvelope({ encrypted: 1, iv: 2, tag: 3, salt: 4 })).toBe(false);
  });
});
