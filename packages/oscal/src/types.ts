/**
 * NIST OSCAL catalog model — the subset matproof consumes.
 *
 * Deliberately partial. OSCAL defines eight models across four layers; this
 * covers the control layer's `catalog` only, and within it only the fields we
 * map onto FrameworkEditorFramework / FrameworkEditorRequirement /
 * FrameworkEditorControlTemplate. Every object is `looseObject` so unknown
 * OSCAL fields survive a round-trip instead of being silently dropped —
 * publishers add props and links we don't model yet, and a parse error on an
 * unrecognised field would make us brittle against a moving spec.
 *
 * Source of truth for the shapes: https://pages.nist.gov/OSCAL-Reference/
 * Validated against the BSI Grundschutz++ catalog (OSCAL 1.1.3).
 */
import { z } from 'zod';

/** Namespaced key/value annotation. BSI uses these for sec_level, effort_level, threats, CIA. */
export const oscalPropSchema = z.looseObject({
  name: z.string(),
  value: z.string(),
  uuid: z.string().optional(),
  ns: z.string().optional(),
  class: z.string().optional(),
  group: z.string().optional(),
  remarks: z.string().optional(),
});
export type OscalProp = z.infer<typeof oscalPropSchema>;

export const oscalLinkSchema = z.looseObject({
  href: z.string(),
  rel: z.string().optional(),
  'media-type': z.string().optional(),
  text: z.string().optional(),
});
export type OscalLink = z.infer<typeof oscalLinkSchema>;

/**
 * Parameter referenced from prose via `{{ insert: param, <id> }}`.
 * `values` is what we substitute; `select.choice` is the fallback when a
 * publisher offers options instead of a fixed value.
 */
export const oscalParamSchema = z.looseObject({
  id: z.string(),
  class: z.string().optional(),
  label: z.string().optional(),
  usage: z.string().optional(),
  values: z.array(z.string()).optional(),
  select: z
    .looseObject({
      'how-many': z.string().optional(),
      choice: z.array(z.string()).optional(),
    })
    .optional(),
  props: z.array(oscalPropSchema).optional(),
  links: z.array(oscalLinkSchema).optional(),
  remarks: z.string().optional(),
});
export type OscalParam = z.infer<typeof oscalParamSchema>;

/**
 * Prose-bearing subdivision of a control. We read `name: "statement"` for the
 * requirement text and `name: "guidance"` for the auditor-facing explanation.
 * Recursive: parts nest arbitrarily deep.
 */
export interface OscalPart {
  id?: string;
  name: string;
  ns?: string;
  class?: string;
  title?: string;
  prose?: string;
  props?: OscalProp[];
  links?: OscalLink[];
  parts?: OscalPart[];
  [key: string]: unknown;
}
export const oscalPartSchema: z.ZodType<OscalPart> = z.lazy(() =>
  z.looseObject({
    id: z.string().optional(),
    name: z.string(),
    ns: z.string().optional(),
    class: z.string().optional(),
    title: z.string().optional(),
    prose: z.string().optional(),
    props: z.array(oscalPropSchema).optional(),
    links: z.array(oscalLinkSchema).optional(),
    parts: z.array(oscalPartSchema).optional(),
  }),
);

/**
 * A single requirement. Controls nest — in Grundschutz++ 126 controls carry
 * child controls, which are sub-requirements rather than NIST-style
 * enhancements. Both parent and child become their own matproof requirement.
 */
export interface OscalControl {
  id: string;
  class?: string;
  title: string;
  params?: OscalParam[];
  props?: OscalProp[];
  links?: OscalLink[];
  parts?: OscalPart[];
  controls?: OscalControl[];
  [key: string]: unknown;
}
export const oscalControlSchema: z.ZodType<OscalControl> = z.lazy(() =>
  z.looseObject({
    id: z.string(),
    class: z.string().optional(),
    title: z.string(),
    params: z.array(oscalParamSchema).optional(),
    props: z.array(oscalPropSchema).optional(),
    links: z.array(oscalLinkSchema).optional(),
    parts: z.array(oscalPartSchema).optional(),
    controls: z.array(oscalControlSchema).optional(),
  }),
);

/**
 * Grouping of controls. Grundschutz++ uses two levels: 20 top-level Themen and
 * 139 leaf Praktiken. `id` is optional in OSCAL, so anything that keys off it
 * must tolerate its absence.
 */
export interface OscalGroup {
  id?: string;
  class?: string;
  title: string;
  params?: OscalParam[];
  props?: OscalProp[];
  links?: OscalLink[];
  parts?: OscalPart[];
  groups?: OscalGroup[];
  controls?: OscalControl[];
  [key: string]: unknown;
}
export const oscalGroupSchema: z.ZodType<OscalGroup> = z.lazy(() =>
  z.looseObject({
    id: z.string().optional(),
    class: z.string().optional(),
    title: z.string(),
    params: z.array(oscalParamSchema).optional(),
    props: z.array(oscalPropSchema).optional(),
    links: z.array(oscalLinkSchema).optional(),
    parts: z.array(oscalPartSchema).optional(),
    groups: z.array(oscalGroupSchema).optional(),
    controls: z.array(oscalControlSchema).optional(),
  }),
);

export const oscalMetadataSchema = z.looseObject({
  title: z.string(),
  'last-modified': z.string(),
  version: z.string(),
  'oscal-version': z.string(),
  published: z.string().optional(),
  remarks: z.string().optional(),
  props: z.array(oscalPropSchema).optional(),
  links: z.array(oscalLinkSchema).optional(),
});
export type OscalMetadata = z.infer<typeof oscalMetadataSchema>;

export const oscalCatalogBodySchema = z.looseObject({
  uuid: z.string(),
  metadata: oscalMetadataSchema,
  params: z.array(oscalParamSchema).optional(),
  controls: z.array(oscalControlSchema).optional(),
  groups: z.array(oscalGroupSchema).optional(),
  'back-matter': z.unknown().optional(),
});
export type OscalCatalogBody = z.infer<typeof oscalCatalogBodySchema>;

/** OSCAL JSON wraps the catalog in a single `catalog` key. */
export const oscalCatalogDocumentSchema = z.looseObject({
  catalog: oscalCatalogBodySchema,
});
export type OscalCatalogDocument = z.infer<typeof oscalCatalogDocumentSchema>;

/**
 * Node that can hold groups and controls — a catalog body or a group.
 * The tree walkers in `walk.ts` take this rather than either concrete type.
 */
export type OscalControlContainer = Pick<OscalGroup, 'groups' | 'controls'>;
