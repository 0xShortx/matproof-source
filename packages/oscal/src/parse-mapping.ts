/**
 * Parse an OSCAL `mapping-collection` document.
 *
 * The mapping model is newer and less settled than the catalog model, and the
 * BSI's own crosswalk exercises that: `ISO27001-AnnexA-to-GS++-mapping.json`
 * declares oscal-version 1.2.2 but carries a `mapping-collection.provenance`
 * field the NIST 1.2.2 schema does not define. Validating strictly would mean
 * rejecting the BSI's published crosswalk on a field that costs us nothing.
 *
 * So this is lenient by design (D7): every object is `looseObject`, unknown
 * top-level keys survive, and only the fields we actually resolve into
 * RequirementCrosswalk rows are required. What is NOT lenient is the resolution
 * step in the transform — an id that doesn't resolve is an error there, because
 * a silently dropped mapping is a silently wrong coverage number.
 *
 * Source of truth: https://pages.nist.gov/OSCAL-Reference/models/latest/mapping-collection/
 */
import { z } from 'zod';
import { isSupportedOscalVersion, OscalParseError, OscalVersionError } from './parse-catalog.js';
import { oscalMetadataSchema, oscalPropSchema } from './types.js';

/**
 * One end of a map entry. OSCAL allows several `type`s; BSI uses `control`
 * throughout, and `id-ref` is the control id in the referenced catalog.
 */
export const oscalMapEndpointSchema = z.looseObject({
  type: z.string(),
  'id-ref': z.string(),
});
export type OscalMapEndpoint = z.infer<typeof oscalMapEndpointSchema>;

/**
 * OSCAL's relationship vocabulary, as BSI uses it.
 *
 * Direction matters and is easy to get backwards: `subset-of` on a map whose
 * source is ISO and target is GS++ means *the ISO control is a subset of what
 * GS++ demands* — so ISO evidence is relevant but does not close the GS++
 * requirement. Only `equivalent-to` / `equal-to` carry evidence in full.
 */
export const oscalMapEntrySchema = z.looseObject({
  uuid: z.string().optional(),
  relationship: z.string(),
  sources: z.array(oscalMapEndpointSchema),
  targets: z.array(oscalMapEndpointSchema),
  props: z.array(oscalPropSchema).optional(),
  remarks: z.string().optional(),
});
export type OscalMapEntry = z.infer<typeof oscalMapEntrySchema>;

export const oscalMappingSchema = z.looseObject({
  uuid: z.string().optional(),
  method: z.string().optional(),
  'matching-rationale': z.string().optional(),
  status: z.string().optional(),
  'source-resource': z.looseObject({ type: z.string().optional(), href: z.string().optional() }).optional(),
  'target-resource': z.looseObject({ type: z.string().optional(), href: z.string().optional() }).optional(),
  maps: z.array(oscalMapEntrySchema),
});
export type OscalMapping = z.infer<typeof oscalMappingSchema>;

export const oscalMappingCollectionBodySchema = z.looseObject({
  uuid: z.string(),
  metadata: oscalMetadataSchema,
  mappings: z.array(oscalMappingSchema),
});
export type OscalMappingCollectionBody = z.infer<typeof oscalMappingCollectionBodySchema>;

export const oscalMappingDocumentSchema = z.looseObject({
  'mapping-collection': oscalMappingCollectionBodySchema,
});

/** Flattened map entry, with the mapping block's resource hrefs carried along. */
export interface FlatMapEntry {
  entry: OscalMapEntry;
  relationship: string;
  sourceId: string;
  targetId: string;
  /** `href` of the mapping block's source catalog, when the publisher set one. */
  sourceCatalog?: string;
  /** `href` of the mapping block's target catalog, when the publisher set one. */
  targetCatalog?: string;
}

/**
 * Validate an already-parsed JSON value as an OSCAL mapping-collection.
 *
 * Version-gated on the same minor lines as catalogs, and for the same reason:
 * a spec bump that reshapes the model should say so once rather than as a wall
 * of Zod issues.
 */
export function parseMapping(input: unknown, source = '<unknown>'): OscalMappingCollectionBody {
  const result = oscalMappingDocumentSchema.safeParse(input);
  if (!result.success) {
    const issues = result.error.issues
      .slice(0, 5)
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    const more = result.error.issues.length > 5 ? ` (+${result.error.issues.length - 5} more)` : '';
    throw new OscalParseError(
      `${source} is not a valid OSCAL mapping-collection — ${issues}${more}`,
    );
  }

  const collection = result.data['mapping-collection'];
  const version = collection.metadata['oscal-version'];
  if (!isSupportedOscalVersion(version)) {
    throw new OscalVersionError(
      version,
      `${source} declares oscal-version "${version}", which this parser has not been validated against`,
    );
  }

  return collection;
}

export function parseMappingJson(json: string, source = '<unknown>'): OscalMappingCollectionBody {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (error) {
    throw new OscalParseError(
      `${source} is not valid JSON — ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  return parseMapping(parsed, source);
}

/**
 * Expand every map entry into one (source, target) pair.
 *
 * OSCAL lets a single entry carry several sources and several targets, meaning
 * "these together relate to those together". `RequirementCrosswalk` is a
 * pairwise table, so an N×M entry becomes N×M rows. That is a real loss of
 * fidelity — the fan-out reads as N×M independent claims when the publisher
 * made one joint claim — and it is why the transform records the entry's own
 * source and target counts in `curatorNotes` rather than dropping the context.
 */
export function flattenMaps(collection: OscalMappingCollectionBody): FlatMapEntry[] {
  const flat: FlatMapEntry[] = [];
  for (const mapping of collection.mappings) {
    const sourceCatalog = mapping['source-resource']?.href;
    const targetCatalog = mapping['target-resource']?.href;
    for (const entry of mapping.maps) {
      for (const source of entry.sources) {
        for (const target of entry.targets) {
          flat.push({
            entry,
            relationship: entry.relationship,
            sourceId: source['id-ref'],
            targetId: target['id-ref'],
            sourceCatalog,
            targetCatalog,
          });
        }
      }
    }
  }
  return flat;
}
