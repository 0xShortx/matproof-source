/**
 * Encryption for persisted Annex IV connector credentials.
 *
 * Produces the same envelope as CredentialVaultService (AES-256-GCM, scrypt
 * key derivation from ENCRYPTION_KEY, per-value salt + iv + auth tag), so a
 * credential written by either path can be read by the other.
 *
 * WHY THIS EXISTS SEPARATELY
 * --------------------------
 * CredentialVaultService is a Nest provider whose constructor requires two
 * repositories. The connector sync runs inside a Trigger.dev task, outside the
 * Nest DI container, so it cannot resolve that provider. Rather than
 * instantiating the service with null repositories — which works today only
 * because encrypt/decrypt happen not to touch them, and would break silently
 * the moment that changed — the crypto is expressed here as plain functions.
 *
 * The parameters below MUST stay in step with
 * integration-platform/services/credential-vault.service.ts. Consolidating the
 * two into one shared module is the right end state, but that touches the
 * integration platform, which has live customers; it is a separate change with
 * its own review rather than a side effect of the AI Act work.
 */

import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const SALT_LENGTH = 16;
const KEY_LENGTH = 32;

export interface EncryptedEnvelope {
  encrypted: string;
  iv: string;
  tag: string;
  salt: string;
}

function getSecretKey(): string {
  const secretKey = process.env.ENCRYPTION_KEY;
  if (!secretKey) {
    throw new Error('ENCRYPTION_KEY environment variable is not set');
  }
  return secretKey;
}

function deriveKey(secret: string, salt: Buffer): Buffer {
  return scryptSync(secret, salt, KEY_LENGTH, { N: 16384, r: 8, p: 1 });
}

export function encryptConnectorCredential(plaintext: string): EncryptedEnvelope {
  const salt = randomBytes(SALT_LENGTH);
  const iv = randomBytes(IV_LENGTH);
  const key = deriveKey(getSecretKey(), salt);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);

  return {
    encrypted: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    salt: salt.toString('base64'),
  };
}

/** Type guard — stored JSON is `unknown` until proven otherwise. */
export function isEncryptedEnvelope(value: unknown): value is EncryptedEnvelope {
  if (value === null || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.encrypted === 'string' &&
    typeof v.iv === 'string' &&
    typeof v.tag === 'string' &&
    typeof v.salt === 'string'
  );
}

/**
 * Decrypt a stored credential. Returns null when there is nothing to decrypt
 * (public HuggingFace models need no token).
 *
 * A malformed envelope throws rather than returning null: silently treating a
 * corrupt credential as "no credential" would turn an authentication failure
 * into a confusing 404 from the registry.
 */
export async function decryptConnectorCredential(
  stored: unknown,
): Promise<string | null> {
  if (stored === null || stored === undefined) return null;

  if (!isEncryptedEnvelope(stored)) {
    throw new Error('Stored connector credential is not a valid encrypted envelope.');
  }

  const key = deriveKey(getSecretKey(), Buffer.from(stored.salt, 'base64'));
  const decipher = createDecipheriv(ALGORITHM, key, Buffer.from(stored.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(stored.tag, 'base64'));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(stored.encrypted, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
