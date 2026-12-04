import type { Prisma } from '@db';

/**
 * Resolves evidence that reaches a requirement through a curated crosswalk.
 *
 * A `RequirementCrosswalk` says "ISO 27001 A.7.7 covers Grundschutz++ GEB.5.1,
 * fully". Until now that statement was only ever rendered as a badge next to a
 * hyperlink — `evidenceInheritance` was read in exactly one display component
 * and nowhere else, so no evidence actually moved. This resolves the statement
 * against the org's real data.
 *
 * The hop is one step further out than the direct-evidence query the requirement
 * page already runs: instead of reading evidence links on *this* requirement's
 * maps, read them on the *source* requirement's maps, inside this org's instance
 * of the source framework.
 *
 * Display-only by design. Nothing here feeds the compliance score — that would
 * move every customer's reported percentage off the back of curated mappings
 * rather than work they did, and it needs its own decision.
 */

/** The `include` shape must match the direct-evidence query so one renderer serves both. */
export const inheritedEvidenceInclude = {
  evidenceSubmission: {
    select: {
      id: true,
      formType: true,
      status: true,
      submittedAt: true,
      submittedBy: {
        select: { id: true, user: { select: { name: true, email: true } } },
      },
    },
  },
  control: { select: { id: true, name: true } },
  linkedBy: { select: { id: true, user: { select: { name: true, email: true } } } },
} satisfies Prisma.EvidenceLinkInclude;

/** Only these transfer evidence. `none` is a curator saying it does not. */
type InheritingLevel = 'full' | 'partial';

/** Evidence link with exactly the relations the renderer needs. */
export type InheritedEvidenceLink = Prisma.EvidenceLinkGetPayload<{
  include: typeof inheritedEvidenceInclude;
}>;

/**
 * Only the two delegates this resolver touches. Narrower than the full client
 * so the function cannot quietly grow a dependency on another table, and so a
 * test can supply two stubs instead of a whole Prisma mock.
 */
type EvidenceDbClient = Pick<Prisma.TransactionClient, 'requirementMap' | 'evidenceLink'>;

export interface IncomingCrosswalk {
  id: string;
  evidenceInheritance: string;
  sourceRequirement?: {
    id: string;
    name: string;
    identifier: string | null;
    framework: { id: string; name: string };
  };
}

export interface InheritedEvidenceGroup {
  crosswalkId: string;
  inheritance: InheritingLevel;
  sourceRequirement: NonNullable<IncomingCrosswalk['sourceRequirement']>;
  evidenceLinks: InheritedEvidenceLink[];
}

interface GetInheritedEvidenceArgs {
  db: EvidenceDbClient;
  organizationId: string;
  incomingCrosswalks: IncomingCrosswalk[];
  /** frameworkId → frameworkInstanceId for frameworks this org has enabled. */
  frameworkInstanceByFrameworkId: Record<string, string>;
}

export async function getInheritedEvidence({
  db,
  organizationId,
  incomingCrosswalks,
  frameworkInstanceByFrameworkId,
}: GetInheritedEvidenceArgs): Promise<InheritedEvidenceGroup[]> {
  // Filter BEFORE querying, on two counts.
  //
  // `none` is dropped because the curator explicitly recorded that evidence does
  // not transfer across this mapping. Surfacing it anyway would make the whole
  // curation decorative — this is the line the feature rests on.
  //
  // A source framework the org has not enabled is dropped because there is no
  // FrameworkInstance, therefore no RequirementMaps, therefore nothing to read.
  const eligible = incomingCrosswalks.flatMap((cw) => {
    const source = cw.sourceRequirement;
    if (!source) return [];
    if (cw.evidenceInheritance !== 'full' && cw.evidenceInheritance !== 'partial') return [];
    const instanceId = frameworkInstanceByFrameworkId[source.framework.id];
    if (!instanceId) return [];
    return [{ crosswalk: cw, source, instanceId, inheritance: cw.evidenceInheritance }];
  });

  if (eligible.length === 0) return [];

  // archivedAt: null — a map archived by a framework sync must not resurrect
  // evidence that the framework itself no longer maps.
  const maps = await db.requirementMap.findMany({
    where: {
      requirementId: { in: [...new Set(eligible.map((e) => e.source.id))] },
      frameworkInstanceId: { in: [...new Set(eligible.map((e) => e.instanceId))] },
      archivedAt: null,
    },
    select: { id: true, requirementId: true, frameworkInstanceId: true },
  });

  if (maps.length === 0) return [];

  const links = await db.evidenceLink.findMany({
    where: {
      requirementMapId: { in: maps.map((m) => m.id) },
      // Redundant with the map scoping above, but stated explicitly: a tenancy
      // filter should never be something a reader has to infer transitively.
      organizationId,
    },
    include: inheritedEvidenceInclude,
  });

  const linksByMapId = new Map<string, InheritedEvidenceLink[]>();
  for (const link of links) {
    if (!link.requirementMapId) continue;
    const bucket = linksByMapId.get(link.requirementMapId);
    if (bucket) bucket.push(link);
    else linksByMapId.set(link.requirementMapId, [link]);
  }

  return eligible.flatMap(({ crosswalk, source, instanceId, inheritance }) => {
    const evidenceLinks = maps
      .filter((m) => m.requirementId === source.id && m.frameworkInstanceId === instanceId)
      .flatMap((m) => linksByMapId.get(m.id) ?? []);

    if (evidenceLinks.length === 0) return [];

    return [
      {
        crosswalkId: crosswalk.id,
        inheritance: inheritance as InheritingLevel,
        sourceRequirement: source,
        evidenceLinks,
      },
    ];
  });
}
