/**
 * Sealed Evidence Bundle — manifest types.
 *
 * Format id:  sealed-evidence-bundle/v1
 * Media type: application/vnd.sealed-evidence-bundle+zip
 * Public spec: https://matproof.com/spec/sealed-evidence-bundle
 *
 * A bundle is a plain ZIP. `manifest.json` lists every other file with its
 * SHA-256, so an auditor can prove nothing changed after the export.
 * `signature.json` carries our Ed25519 signature over `bundleDigest`.
 *
 * v1 is frozen once published. Add fields in v2, never change v1 semantics.
 */

export const BUNDLE_FORMAT = 'sealed-evidence-bundle' as const;
export const BUNDLE_FORMAT_VERSION = 1 as const;
export const BUNDLE_SPEC_URL =
  'https://matproof.com/spec/sealed-evidence-bundle' as const;
export const BUNDLE_MEDIA_TYPE =
  'application/vnd.sealed-evidence-bundle+zip' as const;

/** Reserved paths. These are never listed inside `manifest.files`. */
export const MANIFEST_PATH = 'manifest.json' as const;
export const SIGNATURE_PATH = 'signature.json' as const;
/**
 * The same file list in `sha256sum` format, so a verifier needs no JSON parser:
 *
 *   sha256sum -c SHA256SUMS   # every file still matches
 *   sha256sum SHA256SUMS      # equals manifest.bundleDigest
 */
export const SHA256SUMS_PATH = 'SHA256SUMS' as const;

export const RESERVED_BUNDLE_PATHS: readonly string[] = [
  MANIFEST_PATH,
  SIGNATURE_PATH,
  SHA256SUMS_PATH,
];

export type BundleFileKind =
  /** Real evidence bytes as uploaded by the customer. */
  | 'artifact'
  /** A PDF we generated from stored data. */
  | 'report'
  /** Machine-readable JSON of the same data. */
  | 'data'
  /** Helper files: README, verify script. */
  | 'meta';

/**
 * Integrity of an `artifact` against the hash recorded when it was uploaded.
 *
 * `mismatch` files stay in the bundle on purpose. An auditor must see the
 * problem. Silent removal would hide it.
 */
export type BundleFileIntegrity = 'verified' | 'unhashed' | 'mismatch';

export interface BundleFileSource {
  type:
    | 'attachment'
    | 'automation_run'
    | 'evidence_submission'
    | 'policy'
    | 'generated';
  id: string;
}

export interface BundleFileEntry {
  /** POSIX path inside the ZIP. Never absolute, never contains `..`. */
  path: string;
  /** SHA-256 (hex) of the bytes in the ZIP. Proves post-export integrity. */
  sha256: string;
  bytes: number;
  kind: BundleFileKind;
  source?: BundleFileSource;
  /**
   * SHA-256 (hex) of the underlying evidence, stable across re-exports.
   *
   * For an `artifact` this equals `sha256`. For a generated `report` the bytes
   * change on every export (jsPDF stamps a creation date), so the diff in
   * Phase 5 compares `contentSha256` instead. Absent when not applicable.
   */
  contentSha256?: string;
  integrity?: BundleFileIntegrity;
}

export interface BundleManifest {
  format: typeof BUNDLE_FORMAT;
  formatVersion: typeof BUNDLE_FORMAT_VERSION;
  spec: typeof BUNDLE_SPEC_URL;
  bundleId: string;
  createdAt: string;
  generator: { product: 'Matproof'; version: string };
  organization: { id: string; name: string };
  scope: BundleScope;
  files: BundleFileEntry[];
  /** `sha256:<hex>` over the canonical file list. See `computeBundleDigest`. */
  bundleDigest: string;
}

export interface BundleScope {
  /** `organization` = every task with evidence. `task` = one task. */
  kind: 'organization' | 'task';
  taskCount: number;
  automationCount: number;
  fileCount: number;
  totalBytes: number;
  /** True when `redactSensitiveData` ran over the JSON payloads. */
  redacted: boolean;
  /**
   * Runs held as `inconclusive` and therefore excluded. A gap in the evidence
   * is not a pass. Naming the count stops a reader from assuming otherwise.
   */
  heldRuns: number;
  /**
   * Paths we could not stand behind, each with the reason: a hash that no
   * longer matches, a file storage would not return, or one dropped at the
   * size ceiling. Listing beats dropping — a reader must see the gap.
   */
  integrityWarnings: string[];
  /** Uploaded files carried in `artifacts/`. */
  attachmentCount?: number;
  /** Published policies rendered into `reports/policies.pdf`. */
  policyCount?: number;
  /** Evidence submissions serialised into `data/submissions/`. */
  submissionCount?: number;
  /** True when the size ceiling stopped collection before the end. */
  truncated?: boolean;
  taskId?: string;
  taskTitle?: string;
}

export interface BundleSignature {
  alg: 'ed25519';
  keyId: string;
  bundleDigest: string;
  /** Base64 raw Ed25519 signature over the ASCII of `bundleDigest`. */
  signature: string;
  signedAt: string;
  publicKeyUrl: string;
}

export interface SigningKeyEntry {
  keyId: string;
  alg: 'ed25519';
  /** Base64 SPKI DER of the public key. */
  publicKey: string;
  validFrom: string;
  validUntil: string | null;
  revokedAt: string | null;
  revokedReason?: string;
}
