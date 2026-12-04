/**
 * Art. 9 risk management file generator.
 *
 * Art. 9 does not ask for "a risk register". It asks for a continuous,
 * iterative risk management system run across the whole lifecycle, documented
 * against a specific set of clauses. A flat list of Risk rows is evidence FOR
 * that system; it is not the artifact itself.
 *
 * So this maps the org's existing Risk rows onto the clause structure the
 * article actually enumerates, and — just as importantly — reports where the
 * mapping comes up empty. A generated file that quietly looks complete because
 * nobody wrote down residual-risk acceptance would be worse than no file: it
 * would give a provider false confidence going into a conformity assessment.
 *
 * Pure function. No database access, no LLM. The narrative prose a provider may
 * want on top is drafted separately; the structure and the gap analysis are
 * deterministic so they can be tested and defended.
 */

/** Prisma Likelihood / Impact enums are 5-point scales; map to an ordinal for comparison. */
const LIKELIHOOD_ORDER = [
  'very_unlikely',
  'unlikely',
  'possible',
  'likely',
  'very_likely',
] as const;

const IMPACT_ORDER = [
  'insignificant',
  'minor',
  'moderate',
  'major',
  'severe',
] as const;

export interface RiskInput {
  id: string;
  title: string;
  description: string;
  category: string;
  status: string;
  likelihood: string;
  impact: string;
  residualLikelihood: string;
  residualImpact: string;
  treatmentStrategy: string;
  treatmentStrategyDescription?: string | null;
}

export interface AiSystemInput {
  id: string;
  name: string;
  purpose?: string | null;
  riskCategory?: string | null;
  annexIiiCategory?: string | null;
  humanOversightType?: string | null;
  postMarketMonitoringEnabled?: boolean | null;
  lastMonitoringReviewAt?: Date | string | null;
}

export type Art9MeasureKind =
  /** Art. 9(5)(a) — eliminate or reduce through design and development. */
  | 'design_elimination'
  /** Art. 9(5)(b) — mitigation and control for risks that cannot be eliminated. */
  | 'mitigation_control'
  /** Art. 9(5)(c) — information to deployers under Art. 13, and training. */
  | 'information_training'
  /** No measure: the risk is carried as residual. */
  | 'accepted';

export interface Art9RiskEntry {
  riskId: string;
  title: string;
  description: string;
  category: string;
  status: string;
  grossLikelihood: string;
  grossImpact: string;
  residualLikelihood: string;
  residualImpact: string;
  measureKind: Art9MeasureKind;
  measureDescription: string | null;
  /** True when the treatment did not move either residual axis. */
  treatmentIneffective: boolean;
}

export type Art9GapCode =
  | 'no_risks_identified'
  | 'missing_treatment_description'
  | 'residual_risk_not_reduced'
  | 'open_risks_outstanding'
  | 'post_market_monitoring_disabled'
  | 'no_post_market_review_yet'
  | 'vulnerable_groups_not_assessed';

export interface Art9Gap {
  code: Art9GapCode;
  clause: string;
  detail: string;
  /** Risk ids the gap concerns, when it is risk-specific. */
  riskIds?: string[];
}

export interface Art9RiskFile {
  systemId: string;
  systemName: string;
  generatedAt: string;

  /** Art. 9(2)(a) — known and reasonably foreseeable risks under intended use. */
  identifiedRisks: Art9RiskEntry[];
  /** Art. 9(2)(b) — risks under intended use and reasonably foreseeable misuse. */
  intendedUseAndMisuse: {
    intendedPurpose: string | null;
    risksUnderIntendedUse: number;
    foreseeableMisuseAssessed: boolean;
  };
  /** Art. 9(2)(c) — risks derived from post-market monitoring data (Art. 72). */
  postMarketDerived: {
    monitoringEnabled: boolean;
    lastReviewAt: string | null;
    feedsRiskManagement: boolean;
  };
  /** Art. 9(2)(d) + 9(5) — measures adopted, grouped by the 9(5) hierarchy. */
  measures: Record<Art9MeasureKind, Art9RiskEntry[]>;
  /** Art. 9(5) — residual risk position. */
  residualRisk: {
    acceptedCount: number;
    unreducedCount: number;
    highestResidualLikelihood: string | null;
    highestResidualImpact: string | null;
  };
  /** Art. 9(9) — adverse impact on under-18s and other vulnerable groups. */
  vulnerableGroups: {
    assessed: boolean;
    relatedRiskIds: string[];
  };

  gaps: Art9Gap[];
  /** 0..1 completeness across the clauses this generator can evaluate. */
  completeness: number;
}

function ordinal(value: string, scale: readonly string[]): number {
  const index = scale.indexOf(value as never);
  // An unrecognised value must not silently rank lowest — that would read as
  // "no risk". Rank it highest so it surfaces rather than hides.
  return index === -1 ? scale.length : index;
}

function measureKindFor(risk: RiskInput): Art9MeasureKind {
  switch (risk.treatmentStrategy) {
    case 'avoid':
      return 'design_elimination';
    case 'mitigate':
    case 'transfer':
      return 'mitigation_control';
    case 'accept':
      return 'accepted';
    default:
      // Unknown strategy: treat as information/training rather than asserting
      // a design control we cannot evidence.
      return 'information_training';
  }
}

/**
 * Heuristic for Art. 9(9). Keyword matching over risk text is a weak signal, so
 * this only ever reports "assessed / not assessed" and names the matching
 * risks — it never claims the assessment was adequate.
 */
const VULNERABLE_GROUP_TERMS = [
  'child',
  'children',
  'minor',
  'under 18',
  'under-18',
  'vulnerable',
  'elderly',
  'disabilit',
  'kind',
  'minderjährig',
];

export function generateArt9RiskFile(input: {
  aiSystem: AiSystemInput;
  risks: RiskInput[];
  now: Date;
}): Art9RiskFile {
  const { aiSystem, risks, now } = input;

  const entries: Art9RiskEntry[] = risks.map((risk) => {
    const grossScore =
      ordinal(risk.likelihood, LIKELIHOOD_ORDER) + ordinal(risk.impact, IMPACT_ORDER);
    const residualScore =
      ordinal(risk.residualLikelihood, LIKELIHOOD_ORDER) +
      ordinal(risk.residualImpact, IMPACT_ORDER);

    const kind = measureKindFor(risk);

    return {
      riskId: risk.id,
      title: risk.title,
      description: risk.description,
      category: risk.category,
      status: risk.status,
      grossLikelihood: risk.likelihood,
      grossImpact: risk.impact,
      residualLikelihood: risk.residualLikelihood,
      residualImpact: risk.residualImpact,
      measureKind: kind,
      measureDescription: risk.treatmentStrategyDescription ?? null,
      // A treatment that claims to mitigate but leaves residual risk exactly
      // where gross risk was has not been evidenced as effective.
      treatmentIneffective: kind !== 'accepted' && residualScore >= grossScore,
    };
  });

  const measures: Record<Art9MeasureKind, Art9RiskEntry[]> = {
    design_elimination: [],
    mitigation_control: [],
    information_training: [],
    accepted: [],
  };
  for (const entry of entries) measures[entry.measureKind].push(entry);

  const vulnerableMatches = entries.filter((entry) => {
    const haystack = `${entry.title} ${entry.description}`.toLowerCase();
    return VULNERABLE_GROUP_TERMS.some((term) => haystack.includes(term));
  });

  const gaps: Art9Gap[] = [];

  if (entries.length === 0) {
    gaps.push({
      code: 'no_risks_identified',
      clause: 'Art. 9(2)(a)',
      detail:
        'No risks are linked to this AI system. Art. 9(2)(a) requires identification and analysis of known and reasonably foreseeable risks to health, safety and fundamental rights.',
    });
  }

  const missingTreatment = entries.filter(
    (e) => e.measureKind !== 'accepted' && !e.measureDescription,
  );
  if (missingTreatment.length > 0) {
    gaps.push({
      code: 'missing_treatment_description',
      clause: 'Art. 9(2)(d)',
      detail:
        'Risks carry a treatment strategy but no description of the measure adopted. Art. 9(2)(d) requires appropriate and targeted risk management measures to be documented.',
      riskIds: missingTreatment.map((e) => e.riskId),
    });
  }

  const unreduced = entries.filter((e) => e.treatmentIneffective);
  if (unreduced.length > 0) {
    gaps.push({
      code: 'residual_risk_not_reduced',
      clause: 'Art. 9(5)',
      detail:
        'Residual risk is not lower than gross risk despite a mitigation or elimination strategy. Art. 9(5) requires residual risk to be judged acceptable, which presumes the measure had an effect.',
      riskIds: unreduced.map((e) => e.riskId),
    });
  }

  const openRisks = entries.filter((e) => e.status === 'open');
  if (openRisks.length > 0) {
    gaps.push({
      code: 'open_risks_outstanding',
      clause: 'Art. 9(2)',
      detail:
        'Risks remain open. Art. 9(2) describes a continuous iterative process requiring regular systematic review and updating.',
      riskIds: openRisks.map((e) => e.riskId),
    });
  }

  if (!aiSystem.postMarketMonitoringEnabled) {
    gaps.push({
      code: 'post_market_monitoring_disabled',
      clause: 'Art. 9(2)(c)',
      detail:
        'Post-market monitoring is not enabled, so risks arising from Art. 72 monitoring data cannot be evaluated.',
    });
  } else if (!aiSystem.lastMonitoringReviewAt) {
    gaps.push({
      code: 'no_post_market_review_yet',
      clause: 'Art. 9(2)(c)',
      detail:
        'Post-market monitoring is enabled but no review has been completed yet, so there is no Art. 72 data feeding the risk management system.',
    });
  }

  if (vulnerableMatches.length === 0) {
    gaps.push({
      code: 'vulnerable_groups_not_assessed',
      clause: 'Art. 9(9)',
      detail:
        'No risk mentions minors or other vulnerable groups. Art. 9(9) requires providers to consider whether the system is likely to have an adverse impact on persons under 18 and, as appropriate, other vulnerable groups. Confirm this was assessed.',
    });
  }

  // Six clause areas this generator can evaluate. Deliberately not weighted:
  // a weighting would imply a judgement about relative legal importance that
  // the Act does not make.
  const CLAUSE_CHECKS = 6;
  const failed = new Set(
    gaps.map((g) => (g.code === 'no_post_market_review_yet' ? 'pmm' : g.code)),
  );
  const completeness = Math.max(0, (CLAUSE_CHECKS - failed.size) / CLAUSE_CHECKS);

  const lastReview = aiSystem.lastMonitoringReviewAt
    ? new Date(aiSystem.lastMonitoringReviewAt).toISOString()
    : null;

  const sortedResidual = [...entries].sort(
    (a, b) =>
      ordinal(b.residualLikelihood, LIKELIHOOD_ORDER) +
      ordinal(b.residualImpact, IMPACT_ORDER) -
      (ordinal(a.residualLikelihood, LIKELIHOOD_ORDER) +
        ordinal(a.residualImpact, IMPACT_ORDER)),
  );

  return {
    systemId: aiSystem.id,
    systemName: aiSystem.name,
    generatedAt: now.toISOString(),

    identifiedRisks: entries,

    intendedUseAndMisuse: {
      intendedPurpose: aiSystem.purpose ?? null,
      risksUnderIntendedUse: entries.length,
      // We can evidence that misuse was considered only if a risk says so.
      foreseeableMisuseAssessed: entries.some((e) =>
        `${e.title} ${e.description}`.toLowerCase().includes('misuse'),
      ),
    },

    postMarketDerived: {
      monitoringEnabled: Boolean(aiSystem.postMarketMonitoringEnabled),
      lastReviewAt: lastReview,
      feedsRiskManagement: Boolean(aiSystem.postMarketMonitoringEnabled && lastReview),
    },

    measures,

    residualRisk: {
      acceptedCount: measures.accepted.length,
      unreducedCount: unreduced.length,
      highestResidualLikelihood: sortedResidual[0]?.residualLikelihood ?? null,
      highestResidualImpact: sortedResidual[0]?.residualImpact ?? null,
    },

    vulnerableGroups: {
      assessed: vulnerableMatches.length > 0,
      relatedRiskIds: vulnerableMatches.map((e) => e.riskId),
    },

    gaps,
    completeness,
  };
}
