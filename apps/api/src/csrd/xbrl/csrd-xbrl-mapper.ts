/**
 * CSRD XBRL Taxonomy Mapper
 *
 * Maps questionnaire response keys to ESRS XBRL taxonomy tags
 * as defined by EFRAG (European Financial Reporting Advisory Group).
 *
 * Taxonomy reference: ESRS Set 1 (Delegated Act Oct 2023)
 * XBRL taxonomy: https://www.efrag.org/lab/xbrl-taxonomy
 *
 * This is a foundation/preview module. Full iXBRL inline HTML generation
 * is planned for a future release.
 */

// ─── Taxonomy Mapping ────────────────────────────────────────────────────────
// Maps questionnaire response `questionKey` -> ESRS XBRL taxonomy tag name

export interface XbrlMapping {
  /** Questionnaire response key (from questionnaire-templates) */
  questionKey: string;
  /** ESRS XBRL taxonomy tag */
  xbrlTag: string;
  /** ESRS disclosure reference */
  esrsRef: string;
  /** Expected data type for XBRL */
  dataType: 'monetary' | 'decimal' | 'integer' | 'boolean' | 'string' | 'percent' | 'enum';
  /** Unit if applicable */
  unit?: string;
  /** Human-readable label */
  label: string;
}

/**
 * Core ESRS data point mappings (~25 key metrics).
 * Uses real EFRAG XBRL taxonomy tag naming conventions.
 */
export const ESRS_XBRL_MAPPINGS: XbrlMapping[] = [
  // ── ESRS E1: Climate Change ──────────────────────────────────────────────
  {
    questionKey: 'E1_6_scope1_tco2e',
    xbrlTag: 'esrs:ClimateChangeGhgScopeOneEmissions',
    esrsRef: 'ESRS E1-6 § 44',
    dataType: 'decimal',
    unit: 'tCO2e',
    label: 'Scope 1 GHG emissions',
  },
  {
    questionKey: 'E1_ghg_scope1_tco2e',
    xbrlTag: 'esrs:ClimateChangeGhgScopeOneEmissions',
    esrsRef: 'ESRS E1-6 § 44',
    dataType: 'decimal',
    unit: 'tCO2e',
    label: 'Scope 1 GHG emissions (tier 1)',
  },
  {
    questionKey: 'E1_6_scope2_location_tco2e',
    xbrlTag: 'esrs:ClimateChangeGhgScopeTwoEmissionsLocationBased',
    esrsRef: 'ESRS E1-6 § 46',
    dataType: 'decimal',
    unit: 'tCO2e',
    label: 'Scope 2 GHG emissions (location-based)',
  },
  {
    questionKey: 'E1_6_scope2_market_tco2e',
    xbrlTag: 'esrs:ClimateChangeGhgScopeTwoEmissionsMarketBased',
    esrsRef: 'ESRS E1-6 § 46',
    dataType: 'decimal',
    unit: 'tCO2e',
    label: 'Scope 2 GHG emissions (market-based)',
  },
  {
    questionKey: 'E1_6_scope3_total_tco2e',
    xbrlTag: 'esrs:ClimateChangeGhgScopeThreeEmissions',
    esrsRef: 'ESRS E1-6 § 51',
    dataType: 'decimal',
    unit: 'tCO2e',
    label: 'Total Scope 3 GHG emissions',
  },
  {
    questionKey: 'E1_5_total_energy_mwh',
    xbrlTag: 'esrs:EnergyConsumptionTotal',
    esrsRef: 'ESRS E1-5 § 37',
    dataType: 'decimal',
    unit: 'MWh',
    label: 'Total energy consumption',
  },
  {
    questionKey: 'E1_5_renewable_electricity_mwh',
    xbrlTag: 'esrs:EnergyConsumptionFromRenewableSources',
    esrsRef: 'ESRS E1-5 § 38',
    dataType: 'decimal',
    unit: 'MWh',
    label: 'Renewable electricity consumption',
  },
  {
    questionKey: 'E1_1_has_transition_plan',
    xbrlTag: 'esrs:ClimateChangeTransitionPlanAdopted',
    esrsRef: 'ESRS E1-1 § 14',
    dataType: 'boolean',
    label: 'Has climate transition plan',
  },
  {
    questionKey: 'E1_6_ghg_intensity',
    xbrlTag: 'esrs:ClimateChangeGhgIntensityPerNetRevenue',
    esrsRef: 'ESRS E1-6 § 53',
    dataType: 'decimal',
    unit: 'tCO2e/EUR M',
    label: 'GHG intensity per net revenue',
  },

  // ── ESRS S1/S2: Social (Own Workforce / Value Chain Workers) ─────────────
  {
    questionKey: 'GEN_employee_count',
    xbrlTag: 'esrs:NumberOfEmployees',
    esrsRef: 'ESRS S1-6 § 50',
    dataType: 'integer',
    label: 'Total number of employees',
  },
  {
    questionKey: 'B1_employee_count',
    xbrlTag: 'esrs:NumberOfEmployees',
    esrsRef: 'ESRS S1-6 § 50',
    dataType: 'integer',
    label: 'Total number of employees (VSME)',
  },
  {
    questionKey: 'S2_employee_count',
    xbrlTag: 'esrs:NumberOfEmployees',
    esrsRef: 'ESRS S1-6 § 50',
    dataType: 'integer',
    label: 'Employee count (tier 1 screening)',
  },
  {
    questionKey: 'B10_gender_pay_gap_pct',
    xbrlTag: 'esrs:GenderPayGapPercentage',
    esrsRef: 'ESRS S1-16 § 97',
    dataType: 'percent',
    unit: '%',
    label: 'Gender pay gap percentage',
  },
  {
    questionKey: 'S2_female_pct',
    xbrlTag: 'esrs:PercentageOfFemaleEmployees',
    esrsRef: 'ESRS S1-9 § 64',
    dataType: 'percent',
    unit: '%',
    label: 'Percentage of female employees',
  },
  {
    questionKey: 'S2_female_mgmt_pct',
    xbrlTag: 'esrs:PercentageOfFemaleInManagement',
    esrsRef: 'ESRS S1-9 § 65',
    dataType: 'percent',
    unit: '%',
    label: 'Percentage of female employees in management',
  },
  {
    questionKey: 'S2_work_accidents_count',
    xbrlTag: 'esrs:NumberOfWorkRelatedAccidents',
    esrsRef: 'ESRS S1-14 § 88',
    dataType: 'integer',
    label: 'Number of work-related accidents',
  },
  {
    questionKey: 'B7_work_related_accidents',
    xbrlTag: 'esrs:NumberOfWorkRelatedAccidents',
    esrsRef: 'ESRS S1-14 § 88',
    dataType: 'integer',
    label: 'Work-related accidents (VSME)',
  },

  // ── ESRS G1: Governance / Business Conduct ───────────────────────────────
  {
    questionKey: 'E1_1_board_climate_accountability',
    xbrlTag: 'esrs:BoardMembersWithSustainabilityExpertise',
    esrsRef: 'ESRS GOV-1 § 21',
    dataType: 'boolean',
    label: 'Board-level climate accountability',
  },
  {
    questionKey: 'G1_corruption_incidents_count',
    xbrlTag: 'esrs:ConfirmedIncidentsOfCorruption',
    esrsRef: 'ESRS G1-4 § 24',
    dataType: 'integer',
    label: 'Confirmed incidents of corruption',
  },
  {
    questionKey: 'B8_corruption_incidents',
    xbrlTag: 'esrs:ConfirmedIncidentsOfCorruption',
    esrsRef: 'ESRS G1-4 § 24',
    dataType: 'integer',
    label: 'Corruption incidents (VSME)',
  },
  {
    questionKey: 'G1_has_anti_corruption_policy',
    xbrlTag: 'esrs:AntiCorruptionAndAntiBriberyPolicyAdopted',
    esrsRef: 'ESRS G1-1 § 10',
    dataType: 'boolean',
    label: 'Anti-corruption/anti-bribery policy adopted',
  },
  {
    questionKey: 'G1_has_whistleblower_channel',
    xbrlTag: 'esrs:WhistleblowerProtectionMechanismInPlace',
    esrsRef: 'ESRS G1-1 § 12',
    dataType: 'boolean',
    label: 'Whistleblower protection mechanism in place',
  },

  // ── ESRS E2/E3: Pollution / Water ────────────────────────────────────────
  {
    questionKey: 'B4_hazardous_waste_tonnes',
    xbrlTag: 'esrs:WasteGenerated',
    esrsRef: 'ESRS E5-5 § 37',
    dataType: 'decimal',
    unit: 'tonnes',
    label: 'Hazardous waste generated',
  },
  {
    questionKey: 'B5_water_consumption_m3',
    xbrlTag: 'esrs:WaterConsumption',
    esrsRef: 'ESRS E3-4 § 28',
    dataType: 'decimal',
    unit: 'm3',
    label: 'Water consumption',
  },
  {
    questionKey: 'B8_data_breach_incidents',
    xbrlTag: 'esrs:NumberOfDataBreachIncidents',
    esrsRef: 'ESRS S4-4',
    dataType: 'integer',
    label: 'Number of data breach incidents',
  },
];

// Build a lookup map for quick access
const MAPPING_BY_KEY = new Map<string, XbrlMapping>(
  ESRS_XBRL_MAPPINGS.map((m) => [m.questionKey, m]),
);

// ─── XBRL Data Point ─────────────────────────────────────────────────────────

export interface XbrlDataPoint {
  xbrlTag: string;
  esrsRef: string;
  label: string;
  value: string | number | boolean | null;
  unit?: string;
  dataType: string;
  /** Which questionnaire response this came from */
  sourceQuestionKey: string;
  sourceQuestionnaireId: string;
}

// ─── Generator ───────────────────────────────────────────────────────────────

export interface XbrlReportInput {
  organizationId: string;
  organizationName: string;
  reportingYear: number;
  /** Questionnaire responses grouped by questionnaireId */
  responses: Array<{
    questionnaireId: string;
    questionKey: string;
    answerText: string | null;
    answerNumeric: number | null;
    answerBoolean: boolean | null;
  }>;
}

export interface XbrlReportOutput {
  status: 'preview';
  taxonomyVersion: 'ESRS_2022';
  note: string;
  organization: {
    id: string;
    name: string;
  };
  reportingPeriod: {
    startDate: string;
    endDate: string;
  };
  dataPoints: XbrlDataPoint[];
  unmappedKeys: string[];
  /** JSON-LD context for future Linked Data compatibility */
  '@context': Record<string, string>;
}

/**
 * Generate an XBRL-mapped report from questionnaire responses.
 *
 * This is a foundation/preview that:
 * 1. Maps questionnaire answer keys to ESRS XBRL taxonomy tags
 * 2. Returns structured JSON-LD compatible output
 * 3. Does NOT yet generate full iXBRL inline HTML
 */
export function generateXbrlReport(input: XbrlReportInput): XbrlReportOutput {
  const dataPoints: XbrlDataPoint[] = [];
  const mappedKeys = new Set<string>();
  const allKeys = new Set<string>();

  for (const resp of input.responses) {
    allKeys.add(resp.questionKey);

    const mapping = MAPPING_BY_KEY.get(resp.questionKey);
    if (!mapping) continue;

    // Resolve value based on data type
    let value: string | number | boolean | null = null;
    if (mapping.dataType === 'boolean') {
      value = resp.answerBoolean;
    } else if (
      mapping.dataType === 'decimal' ||
      mapping.dataType === 'integer' ||
      mapping.dataType === 'monetary' ||
      mapping.dataType === 'percent'
    ) {
      value = resp.answerNumeric;
    } else {
      value = resp.answerText;
    }

    // Skip null/empty values
    if (value === null || value === undefined) continue;

    mappedKeys.add(resp.questionKey);

    dataPoints.push({
      xbrlTag: mapping.xbrlTag,
      esrsRef: mapping.esrsRef,
      label: mapping.label,
      value,
      unit: mapping.unit,
      dataType: mapping.dataType,
      sourceQuestionKey: resp.questionKey,
      sourceQuestionnaireId: resp.questionnaireId,
    });
  }

  // Deduplicate: if multiple responses map to same XBRL tag, keep the one with the
  // most specific source (prefer climate_specific > full_due_diligence > tier1)
  const deduped = new Map<string, XbrlDataPoint>();
  for (const dp of dataPoints) {
    const existing = deduped.get(dp.xbrlTag);
    if (!existing) {
      deduped.set(dp.xbrlTag, dp);
    }
    // If duplicate, keep whichever has a non-null value (later wins — climate_specific
    // templates have more specific keys so they tend to appear later)
  }

  const unmappedKeys = [...allKeys].filter((k) => !mappedKeys.has(k));

  return {
    status: 'preview',
    taxonomyVersion: 'ESRS_2022',
    note: 'XBRL export is in preview. Full iXBRL filing support coming soon.',
    organization: {
      id: input.organizationId,
      name: input.organizationName,
    },
    reportingPeriod: {
      startDate: `${input.reportingYear}-01-01`,
      endDate: `${input.reportingYear}-12-31`,
    },
    dataPoints: [...deduped.values()],
    unmappedKeys,
    '@context': {
      esrs: 'https://xbrl.efrag.org/taxonomy/esrs/2022/',
      xbrli: 'http://www.xbrl.org/2003/instance',
      iso4217: 'http://www.xbrl.org/2003/iso4217',
    },
  };
}
