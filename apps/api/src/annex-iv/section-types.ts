/**
 * TypeScript shapes for the 9 Annex IV section JSON blobs.
 *
 * These are advisory at the database level (the columns are Json?) but
 * enforced at the service / DTO boundary so the wizard, AI BOM generator,
 * and any future Trigger.dev sync task speak the same shape.
 *
 * Field naming mirrors the Annex IV bullet structure in Regulation (EU)
 * 2024/1689 — Annex IV §1-§9.
 */

// §1 — General description of the AI system
export interface GeneralDescription {
  intendedPurpose?: string;
  providerName?: string;
  providerAddress?: string;
  systemVersion?: string;
  softwareInteractions?: string;
  hardwareDependencies?: string;
  userInterfaces?: string;
  marketingMaterials?: string[];
  formsPlacedOnMarket?: string[];
}

// §2 — Detailed description of elements + development process
export interface DetailedDescription {
  developmentMethods?: string;
  systemArchitecture?: string;
  computationalResources?: string;
  dataSheets?: string; // Reference to data documentation
  trainingMethodology?: string;
  validationMethodology?: string;
  testingMethodology?: string;
  cybersecurityMeasures?: string;
  thirdPartyTools?: Array<{ name: string; version?: string; purpose?: string }>;
}

// §3 — Detailed information about monitoring, functioning, control
export interface MonitoringControlling {
  monitoringCapabilities?: string;
  outputAccuracy?: string;
  expectedAccuracyLevels?: string;
  predictableUnintendedOutcomes?: string;
  humanOversightMeasures?: string;
  inputDataSpecifications?: string;
}

// §4 — Description of appropriateness of performance metrics + limitations
export interface PerformanceLimitations {
  performanceMetrics?: Array<{ name: string; value: string; rationale?: string }>;
  knownLimitations?: string[];
  foreseeableRiskGroups?: string[];
  inputDataLimitations?: string;
  geographicLimitations?: string[];
  temporalLimitations?: string;
}

// §5 — Risk management system per Art. 9
export interface RiskManagement {
  riskAssessmentProcess?: string;
  identifiedRisks?: Array<{
    description: string;
    likelihood?: 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain';
    severity?: 'negligible' | 'minor' | 'moderate' | 'major' | 'catastrophic';
    mitigationMeasures?: string[];
    residualRisk?: string;
  }>;
  testingProcedures?: string;
  riskAcceptanceCriteria?: string;
}

// §6 — Description of changes through lifecycle
export interface ChangesMade {
  changeLog?: Array<{
    date: string;
    version: string;
    description: string;
    impactAssessment?: string;
    approvedBy?: string;
  }>;
  changeManagementProcedure?: string;
}

// §7 — Harmonised standards applied
export interface StandardsApplied {
  harmonisedStandards?: Array<{
    reference: string; // e.g. "ISO/IEC 23894:2023"
    title?: string;
    appliedSections?: string[];
    /**
     * Clause-level mapping: which clauses of this standard evidence which
     * Chapter III Section 2 requirements.
     *
     * WHY THIS SHAPE, NOW, WITH NO DATA BEHIND IT
     * -------------------------------------------
     * No harmonised standard has been cited in the Official Journal yet.
     * CEN-CENELEC JTC 21 is targeting ~Q4 2026 — after the obligations the
     * standards are meant to support, which is the reason the high-risk
     * deadlines moved in the first place.
     *
     * Until one is cited, Art. 11 leaves providers in the fallback position:
     * where no harmonised standard applies, they must instead supply a
     * detailed description of the solutions adopted to meet the Chapter III
     * requirements. That is what `alternativeSolutions` below carries.
     *
     * When standards do land, every provider has to re-express that bespoke
     * justification against the cited clauses. Giving the field a
     * clause-addressable shape now makes that a data migration rather than a
     * schema rewrite — and re-mapping existing evidence is the moment this
     * product is worth the most to a customer who already has a file here.
     *
     * Deliberately NOT populated with any mapping today: asserting that a
     * clause of a draft standard confers presumption of conformity would be
     * exactly the overclaiming we refuse to do on regulatory data.
     */
    clauseMappings?: Array<{
      /** Clause of the standard, e.g. "6.2.3". */
      clause: string;
      /** Requirement identifier in our framework seed, e.g. "frk_rq_euaia_...". */
      requirementId?: string;
      /** Article of the Act this evidences, e.g. "Art. 9(2)(a)". */
      actArticle?: string;
      notes?: string;
    }>;
    /**
     * Whether this standard has been cited in the OJ and therefore confers
     * presumption of conformity under Art. 40. Defaults to false and must stay
     * false until an OJ citation exists.
     */
    confersPresumptionOfConformity?: boolean;
  }>;
  commonSpecifications?: string[];
  /**
   * Art. 11 fallback: where no harmonised standard applies, a detailed
   * description of the solutions adopted to meet the Chapter III Section 2
   * requirements. Today this is the operative field for every provider.
   */
  alternativeSolutions?: string;
}

// §8 — Copy of EU declaration of conformity
export interface EuDeclaration {
  declarationGenerated?: boolean;
  declarationS3Key?: string;
  signedBy?: string;
  signedAt?: string; // ISO date
  declarationText?: string;
}

// §9 — Post-market monitoring plan per Art. 72
export interface PostMarketMonitoring {
  monitoringObjectives?: string;
  monitoringSources?: string[]; // e.g. "telemetry", "incident reports"
  reviewFrequency?: 'continuous' | 'monthly' | 'quarterly' | 'yearly';
  responsibleRoles?: string[];
  incidentReportingProcedure?: string;
  serioustIncidentThreshold?: string;
  feedbackLoopToRiskManagement?: string;
}

/**
 * Convenience union when the service iterates sections generically. The
 * field name is the AnnexIvDocument Prisma column name.
 */
export type AnnexIvSectionField =
  | 'generalDescription'
  | 'detailedDescription'
  | 'monitoringControlling'
  | 'performanceLimitations'
  | 'riskManagement'
  | 'changesMade'
  | 'standardsApplied'
  | 'euDeclaration'
  | 'postMarketMonitoring';

export const ALL_SECTIONS: ReadonlyArray<AnnexIvSectionField> = [
  'generalDescription',
  'detailedDescription',
  'monitoringControlling',
  'performanceLimitations',
  'riskManagement',
  'changesMade',
  'standardsApplied',
  'euDeclaration',
  'postMarketMonitoring',
];
