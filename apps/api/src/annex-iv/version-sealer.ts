/**
 * Sealing and integrity verification for Annex IV document versions.
 *
 * A sealed version is the artifact a provider hands to a notified body or a
 * market surveillance authority responding to an Art. 74 request. For that to
 * mean anything, two properties have to hold:
 *
 *   1. The content is fixed at a date — a version counter that increments in
 *      place cannot show what the file said last March.
 *   2. Any later mutation is detectable — otherwise "sealed" is decoration.
 *
 * Property 2 is what this module provides: a sha256 over a CANONICAL
 * serialisation, so the hash depends on the content and not on incidental key
 * ordering from Postgres/Prisma JSON round-tripping.
 *
 * This is not a claim of cryptographic non-repudiation. The hash proves the
 * stored JSON has not been altered since sealing; it does not prove the
 * provider could not have re-sealed a different document. Digital signatures
 * over the hash (the Signature model already used for declarations) are the
 * upgrade path if a customer needs that — deliberately not built speculatively.
 */

import { createHash } from 'node:crypto';

/** Annex IV §1-§9, in the order the Annex enumerates them. */
export const ANNEX_IV_SECTIONS = [
  'generalDescription',
  'detailedDescription',
  'monitoringControlling',
  'performanceLimitations',
  'riskManagement',
  'changesMade',
  'standardsApplied',
  'euDeclaration',
  'postMarketMonitoring',
] as const;

export type AnnexIvSectionKey = (typeof ANNEX_IV_SECTIONS)[number];

export type SectionSnapshot = Record<string, unknown>;

/**
 * Deterministic serialisation: object keys sorted recursively, array order
 * preserved.
 *
 * Array order is content here — §6 lists changes chronologically and §7 lists
 * standards as applied — so sorting arrays would destroy meaning. Object key
 * order is NOT content: Postgres `jsonb` does not preserve insertion order, so
 * hashing raw JSON.stringify output would produce different hashes for
 * identical documents across a write/read cycle.
 */
export function canonicalise(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sortKeys);

  const source = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(source).sort()) {
    out[key] = sortKeys(source[key]);
  }
  return out;
}

/**
 * Fields that record WHEN something was rendered rather than WHAT it says.
 *
 * The AI BOM stamps `generatedAt` with the current time on every regeneration.
 * Including it in the hash made every hash unique — which silently defeated the
 * whole point of a content hash: two seals of byte-identical documentation
 * produced different hashes, so "nothing changed" was indistinguishable from
 * "something changed", and the no-op seal guard could never fire.
 *
 * Caught by the end-to-end suite, not the unit suites: those mocked the BOM
 * generator, so the hash was accidentally stable.
 */
const VOLATILE_BOM_FIELDS = new Set(['generatedAt']);

function stripVolatile(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value;
  const out: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (VOLATILE_BOM_FIELDS.has(key)) continue;
    out[key] = nested;
  }
  return out;
}

/**
 * Content hash over the sections plus the AI BOM.
 *
 * Both are included because the BOM is part of what a provider presents as the
 * machine-readable description of the system; a BOM that drifted from the
 * sections it was generated from would be a silent inconsistency.
 *
 * Render timestamps are excluded — see VOLATILE_BOM_FIELDS. The hash answers
 * "is this the same documentation?", not "was this rendered at the same
 * moment?".
 */
export function computeContentHash(
  sections: SectionSnapshot,
  aiBomJson: unknown,
): string {
  const payload = canonicalise({
    sections: sortKeys(sections),
    aiBom: aiBomJson ? stripVolatile(aiBomJson) : null,
  });
  return createHash('sha256').update(payload, 'utf8').digest('hex');
}

/**
 * Extract the nine Annex IV sections from a document row.
 *
 * Every section key is present in the output even when empty, so a sealed
 * version records "§5 was blank on this date" rather than being silent about
 * it. An auditor reading a gap needs to know it was a gap, not an omission
 * from the export.
 */
export function extractSections(
  document: Partial<Record<AnnexIvSectionKey, unknown>>,
): SectionSnapshot {
  const out: SectionSnapshot = {};
  for (const key of ANNEX_IV_SECTIONS) {
    out[key] = document[key] ?? null;
  }
  return out;
}

/** Which of the nine sections have no content. Drives the completeness warning on seal. */
export function emptySections(sections: SectionSnapshot): AnnexIvSectionKey[] {
  return ANNEX_IV_SECTIONS.filter((key) => {
    const value = sections[key];
    if (value === null || value === undefined) return true;
    if (typeof value === 'object' && Object.keys(value as object).length === 0) return true;
    return false;
  });
}

export interface IntegrityResult {
  valid: boolean;
  expectedHash: string;
  actualHash: string;
}

/**
 * Re-hash a stored version and compare against the hash written at seal time.
 * A mismatch means the row was modified after sealing — the append-only
 * contract was broken somewhere.
 */
export function verifyIntegrity(version: {
  sections: unknown;
  aiBomJson: unknown;
  contentHash: string;
}): IntegrityResult {
  // Uses the same volatile-field stripping as sealing, so a stored version
  // verifies against the BOM exactly as it was persisted.
  const actualHash = computeContentHash(
    (version.sections ?? {}) as SectionSnapshot,
    version.aiBomJson ?? null,
  );
  return {
    valid: actualHash === version.contentHash,
    expectedHash: version.contentHash,
    actualHash,
  };
}
