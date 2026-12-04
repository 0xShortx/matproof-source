/**
 * Evidence freshness for the Annex IV technical file.
 *
 * WHY PER SECTION
 * ---------------
 * Art. 11 requires the technical documentation to be kept up to date
 * throughout the system's lifecycle. That is a claim about the evidence behind
 * each section, not about the document row. "Edited yesterday" tells a provider
 * nothing; "§4 performance last verified 5 months ago, and the model has been
 * retrained twice since" is the answer they actually need.
 *
 * WHY IT CLOSES THE CHANGE-LEDGER GAP
 * -----------------------------------
 * The substantial-modification engine deliberately treats a lone git commit as
 * `minor`, because flagging every commit would train users to dismiss the
 * tripwire. That leaves one real hole: a code change that alters behaviour
 * WITHOUT touching the model registry or the declared metrics — a tweaked
 * decision threshold, different preprocessing — records as minor and raises
 * nothing.
 *
 * Freshness closes it from the other side. A commit INVALIDATES the sections
 * whose evidence it could have affected, so the file goes stale until someone
 * re-verifies performance. The provider is not interrupted by every push, but
 * they cannot quietly drift either: the technical file stops claiming
 * currency it no longer has.
 */

import { ANNEX_IV_SECTIONS, type AnnexIvSectionKey } from './version-sealer';

export type FreshnessSource = 'manual' | 'llm_draft' | `connector:${string}`;

export interface SectionFreshnessEntry {
  verifiedAt: string;
  source: FreshnessSource;
}

export type SectionFreshnessMap = Partial<Record<AnnexIvSectionKey, SectionFreshnessEntry>>;

export type FreshnessStatus = 'fresh' | 'stale' | 'never_verified' | 'invalidated';

export interface SectionFreshnessResult {
  section: AnnexIvSectionKey;
  status: FreshnessStatus;
  verifiedAt: string | null;
  source: FreshnessSource | null;
  ageDays: number | null;
}

export interface FreshnessReport {
  sections: SectionFreshnessResult[];
  /** 0..1 — share of sections currently fresh. The number to show on a dashboard. */
  score: number;
  freshCount: number;
  staleCount: number;
  neverVerifiedCount: number;
  invalidatedCount: number;
  /** True when anything is not fresh — drives the "file no longer current" banner. */
  needsAttention: boolean;
  policyDays: number;
}

/**
 * Which Annex IV sections a given change type puts in doubt.
 *
 * Deliberately narrow: invalidating everything on every change would make the
 * freshness signal as noisy as the alert-per-commit design it replaces. Each
 * mapping is the set of sections whose *evidence* could no longer be trusted,
 * not merely the sections that mention the changed field.
 */
export const INVALIDATION_MAP: Record<string, AnnexIvSectionKey[]> = {
  // A revision could change behaviour without moving the model registry or the
  // declared metrics — precisely the case the ledger rates `minor`.
  code_revision: ['detailedDescription', 'performanceLimitations', 'monitoringControlling'],
  // A different model invalidates essentially the whole engineering picture.
  model_identity: [
    'generalDescription',
    'detailedDescription',
    'performanceLimitations',
    'riskManagement',
    'monitoringControlling',
  ],
  training_data: ['detailedDescription', 'performanceLimitations', 'riskManagement'],
  accuracy_delta: ['performanceLimitations', 'monitoringControlling'],
  human_oversight: ['monitoringControlling', 'riskManagement'],
  risk_category: ['generalDescription', 'riskManagement', 'standardsApplied'],
  intended_purpose: ['generalDescription', 'riskManagement'],
  gpai_status: ['generalDescription', 'standardsApplied'],
};

/** Sections put in doubt by a set of fired rule ids. */
export function sectionsInvalidatedBy(ruleIds: readonly string[]): AnnexIvSectionKey[] {
  const out = new Set<AnnexIvSectionKey>();
  for (const rule of ruleIds) {
    for (const section of INVALIDATION_MAP[rule] ?? []) out.add(section);
  }
  return [...out];
}

function daysBetween(from: Date, to: Date): number {
  return Math.floor((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Compute the freshness report.
 *
 * `invalidated` wins over an age check: a section re-verified this morning is
 * still not trustworthy if the model was swapped this afternoon.
 */
export function computeFreshness(params: {
  freshness: SectionFreshnessMap | null | undefined;
  policyDays: number;
  now: Date;
  /** Sections invalidated by changes since their last verification. */
  invalidated?: readonly AnnexIvSectionKey[];
  /** Restrict the report to sections that actually have content. */
  populatedSections?: readonly AnnexIvSectionKey[];
}): FreshnessReport {
  const { freshness, policyDays, now, invalidated = [], populatedSections } = params;
  const invalidatedSet = new Set(invalidated);
  const scope = populatedSections ?? ANNEX_IV_SECTIONS;

  const sections: SectionFreshnessResult[] = scope.map((section) => {
    const entry = freshness?.[section];

    if (!entry?.verifiedAt) {
      return {
        section,
        status: 'never_verified' as const,
        verifiedAt: null,
        source: null,
        ageDays: null,
      };
    }

    const verifiedAt = new Date(entry.verifiedAt);
    // A malformed timestamp must not read as fresh — treat it as unverified.
    if (Number.isNaN(verifiedAt.getTime())) {
      return {
        section,
        status: 'never_verified' as const,
        verifiedAt: null,
        source: entry.source ?? null,
        ageDays: null,
      };
    }

    const ageDays = daysBetween(verifiedAt, now);

    if (invalidatedSet.has(section)) {
      return {
        section,
        status: 'invalidated' as const,
        verifiedAt: entry.verifiedAt,
        source: entry.source ?? null,
        ageDays,
      };
    }

    return {
      section,
      status: ageDays > policyDays ? ('stale' as const) : ('fresh' as const),
      verifiedAt: entry.verifiedAt,
      source: entry.source ?? null,
      ageDays,
    };
  });

  const freshCount = sections.filter((s) => s.status === 'fresh').length;
  const staleCount = sections.filter((s) => s.status === 'stale').length;
  const neverVerifiedCount = sections.filter((s) => s.status === 'never_verified').length;
  const invalidatedCount = sections.filter((s) => s.status === 'invalidated').length;

  return {
    sections,
    score: sections.length === 0 ? 0 : freshCount / sections.length,
    freshCount,
    staleCount,
    neverVerifiedCount,
    invalidatedCount,
    needsAttention: freshCount < sections.length,
    policyDays,
  };
}

/**
 * Stamp sections as verified now. Returns a NEW map — the caller writes it
 * back, so this stays pure and testable.
 */
export function markVerified(
  current: SectionFreshnessMap | null | undefined,
  sections: readonly AnnexIvSectionKey[],
  source: FreshnessSource,
  now: Date,
): SectionFreshnessMap {
  const next: SectionFreshnessMap = { ...(current ?? {}) };
  for (const section of sections) {
    next[section] = { verifiedAt: now.toISOString(), source };
  }
  return next;
}
