/**
 * Parse and version-gate an OSCAL catalog document.
 *
 * Two OSCAL versions are in play in the BSI's own repository: the catalogs are
 * 1.1.3 while the ISO 27001 mapping-collection is 1.2.2. Anything that reads
 * BSI content therefore has to accept both minor lines, so the gate is on the
 * major/minor pair rather than an exact string.
 */
import { oscalCatalogDocumentSchema, type OscalCatalogBody } from './types.js';

/** OSCAL minor lines we have actually validated against real content. */
export const SUPPORTED_OSCAL_MINORS = ['1.1', '1.2'] as const;

export class OscalParseError extends Error {
  override readonly name = 'OscalParseError';
}

export class OscalVersionError extends Error {
  override readonly name = 'OscalVersionError';
  constructor(
    readonly foundVersion: string,
    message: string,
  ) {
    super(message);
  }
}

/**
 * `1.1.3` → `1.1`. Returns null for anything that isn't a dotted numeric
 * version, so a garbage value is reported as unsupported rather than crashing.
 */
function minorLine(version: string): string | null {
  const match = /^(\d+)\.(\d+)(?:\.|$)/.exec(version.trim());
  if (!match) return null;
  return `${match[1]}.${match[2]}`;
}

export function isSupportedOscalVersion(version: string): boolean {
  const minor = minorLine(version);
  return minor !== null && (SUPPORTED_OSCAL_MINORS as readonly string[]).includes(minor);
}

/**
 * Read `catalog.metadata.oscal-version` off an unvalidated value, or null when
 * it isn't there in a readable form. Deliberately structural rather than
 * schema-driven: this runs before validation.
 */
function readDeclaredVersion(input: unknown): string | null {
  if (typeof input !== 'object' || input === null) return null;
  const catalog = (input as Record<string, unknown>).catalog;
  if (typeof catalog !== 'object' || catalog === null) return null;
  const metadata = (catalog as Record<string, unknown>).metadata;
  if (typeof metadata !== 'object' || metadata === null) return null;
  const version = (metadata as Record<string, unknown>)['oscal-version'];
  return typeof version === 'string' ? version : null;
}

function unsupportedVersion(version: string, source: string): OscalVersionError {
  return new OscalVersionError(
    version,
    `${source} declares oscal-version "${version}"; supported: ${SUPPORTED_OSCAL_MINORS.map(
      (m) => `${m}.x`,
    ).join(', ')}`,
  );
}

/**
 * Validate an already-parsed JSON value as an OSCAL catalog and return the
 * catalog body.
 *
 * Throws `OscalVersionError` when `oscal-version` is outside the supported
 * minor lines — always naming the version found, because "unsupported OSCAL
 * version" without the number is useless when a publisher bumps the spec.
 * Throws `OscalParseError` when the document doesn't match the catalog shape.
 */
export function parseCatalog(input: unknown, source = '<unknown>'): OscalCatalogBody {
  // Version-gate before shape validation. A future OSCAL line that reshapes the
  // catalog would otherwise surface as a wall of Zod issues, hiding the one fact
  // that explains them: we don't support that version yet.
  const declared = readDeclaredVersion(input);
  if (declared !== null && !isSupportedOscalVersion(declared)) {
    throw unsupportedVersion(declared, source);
  }

  const result = oscalCatalogDocumentSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    const more = result.error.issues.length > 5 ? ` (+${result.error.issues.length - 5} more)` : '';
    throw new OscalParseError(`${source} is not a valid OSCAL catalog — ${issues}${more}`);
  }

  const catalog = result.data.catalog;
  const version = catalog.metadata['oscal-version'];
  if (!isSupportedOscalVersion(version)) {
    throw unsupportedVersion(version, source);
  }

  return catalog;
}

/** Convenience wrapper for a JSON string, so callers don't hand-roll JSON.parse error handling. */
export function parseCatalogJson(json: string, source = '<unknown>'): OscalCatalogBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new OscalParseError(
      `${source} is not valid JSON — ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return parseCatalog(parsed, source);
}
