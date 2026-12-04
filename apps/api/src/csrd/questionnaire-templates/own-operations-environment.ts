import type { QuestionnaireTemplate } from './types';

/**
 * Own Operations Environmental Questionnaire (ESRS E1-E5)
 *
 * Focuses on the reporting entity's OWN environmental footprint
 * (not supplier/value chain). Covers all five environmental ESRS topics
 * with emphasis on Scope 1+2 emissions, energy, pollution, water,
 * biodiversity, and circular economy.
 *
 * Sent when:
 *   - The organisation itself needs to report on its own operations
 *   - As a supplement to value chain questionnaires for own-ops data
 *   - DMA identifies one or more E1-E5 topics as material
 *
 * Coverage:
 *   ESRS E1  Climate Change (own Scope 1+2, energy mix, transition plan)
 *   ESRS E2  Pollution (emissions to air/water/soil, substances of concern)
 *   ESRS E3  Water and Marine Resources (consumption, stress areas, discharge)
 *   ESRS E4  Biodiversity and Ecosystems (protected areas, land use, species)
 *   ESRS E5  Resource Use and Circular Economy (waste, recycling, product design)
 */
export const ownOperationsEnvironmentTemplate: QuestionnaireTemplate = {
  type: 'own_operations_environment',
  title: 'Own Operations Environmental Impact (E1-E5)',
  description:
    'This questionnaire collects environmental data for your own operations across all five ESRS environmental standards: Climate (E1), Pollution (E2), Water (E3), Biodiversity (E4), and Circular Economy (E5). It focuses on direct operational impacts, not your supply chain. Completing this takes approximately 35 minutes.',
  esrsStandards: [
    'ESRS E1-1', 'ESRS E1-4', 'ESRS E1-5', 'ESRS E1-6',
    'ESRS E2-1', 'ESRS E2-2', 'ESRS E2-4',
    'ESRS E3-1', 'ESRS E3-3', 'ESRS E3-4',
    'ESRS E4-1', 'ESRS E4-3', 'ESRS E4-4',
    'ESRS E5-1', 'ESRS E5-3', 'ESRS E5-5',
  ],
  estimatedMinutes: 35,
  questions: [

    // ── E1 — Climate Change (Own Scope 1+2) ───────────────────────────────────

    {
      key: 'E1_own_has_transition_plan',
      text: 'Does your organisation have a climate transition plan for its own operations?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      guidance: 'A transition plan describes how the organisation will decarbonise its own operations (Scope 1+2), including milestones and investment commitments.',
      evidenceRequested: true,
    },
    {
      key: 'E1_own_scope1_emissions',
      text: 'What were your total Scope 1 GHG emissions in the most recent reporting year?',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO2e',
      required: true,
      guidance: 'Scope 1 = direct emissions from sources owned or controlled by your organisation (e.g. combustion in owned boilers, furnaces, vehicles).',
    },
    {
      key: 'E1_own_scope2_location',
      text: 'What were your total Scope 2 GHG emissions (location-based) in the most recent reporting year?',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO2e',
      required: true,
      guidance: 'Scope 2 location-based = emissions from purchased electricity, steam, heating, and cooling using grid-average emission factors.',
    },
    {
      key: 'E1_own_scope2_market',
      text: 'What were your total Scope 2 GHG emissions (market-based) in the most recent reporting year?',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO2e',
      required: false,
      guidance: 'Scope 2 market-based = emissions reflecting specific electricity purchases (e.g. renewable energy certificates, power purchase agreements).',
    },
    {
      key: 'E1_own_total_energy',
      text: 'What was your total energy consumption from own operations in the most recent reporting year?',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: 'MWh',
      required: true,
    },
    {
      key: 'E1_own_renewable_share',
      text: 'What percentage of your total energy consumption comes from renewable sources?',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: '%',
      required: true,
      guidance: 'Include owned renewable generation and purchased renewable energy with credible certificates (e.g. GO, I-REC).',
    },
    {
      key: 'E1_own_energy_mix',
      text: 'What are your primary energy sources?',
      esrsRef: 'ESRS E1-5',
      type: 'multiselect',
      options: [
        'Grid electricity (non-renewable)',
        'Grid electricity (renewable tariff/certificates)',
        'On-site solar PV',
        'On-site wind',
        'Natural gas',
        'Diesel/petrol (fleet)',
        'District heating/cooling',
        'Biomass',
        'Other',
      ],
      required: true,
    },
    {
      key: 'E1_own_reduction_target',
      text: 'Does your organisation have a GHG reduction target for its own operations (Scope 1+2)?',
      esrsRef: 'ESRS E1-4',
      type: 'boolean',
      required: true,
    },
    {
      key: 'E1_own_target_year',
      text: 'If yes, what is the target year for your Scope 1+2 reduction?',
      esrsRef: 'ESRS E1-4',
      type: 'select',
      options: ['2025', '2030', '2035', '2040', '2045', '2050', 'Other'],
      required: false,
    },
    {
      key: 'E1_own_target_reduction_pct',
      text: 'What is the targeted percentage reduction in Scope 1+2 emissions compared to the base year?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'e.g. 42% reduction by 2030 vs. 2019 base year.',
    },

    // ── E2 — Pollution ────────────────────────────────────────────────────────

    {
      key: 'E2_own_has_pollution_policy',
      text: 'Does your organisation have a policy to prevent and control pollution from its own operations?',
      esrsRef: 'ESRS E2-1',
      type: 'boolean',
      required: true,
      guidance: 'This includes policies on air emissions, water discharge, soil contamination, and noise pollution.',
      evidenceRequested: true,
    },
    {
      key: 'E2_own_pollutant_emissions',
      text: 'Does your organisation emit regulated pollutants to air (e.g. NOx, SOx, PM, VOCs)?',
      esrsRef: 'ESRS E2-2',
      type: 'boolean',
      required: true,
      guidance: 'Relevant if you operate combustion plants, manufacturing facilities, or other emission-producing installations.',
    },
    {
      key: 'E2_own_substances_of_concern',
      text: 'Does your organisation produce, use, or distribute substances of concern (as defined by REACH or RoHS)?',
      esrsRef: 'ESRS E2-4',
      type: 'select',
      options: [
        'Yes - REACH registered substances',
        'Yes - RoHS restricted substances',
        'Yes - both REACH and RoHS',
        'No substances of concern',
        'Under assessment',
      ],
      required: true,
      guidance: 'Substances of very high concern (SVHC) under REACH Regulation (EC) No 1907/2006, or restricted substances under RoHS Directive 2011/65/EU.',
    },
    {
      key: 'E2_own_environmental_permits',
      text: 'Does your organisation hold all required environmental permits for its operations?',
      esrsRef: 'ESRS E2-1',
      type: 'boolean',
      required: true,
      guidance: 'e.g. Industrial Emissions Directive (IED) permits, water discharge permits, waste management licences.',
    },
    {
      key: 'E2_own_pollution_incidents',
      text: 'How many pollution incidents (spills, exceedances, regulatory violations) occurred in the most recent reporting year?',
      esrsRef: 'ESRS E2-2',
      type: 'numeric',
      unit: 'incidents',
      required: false,
    },

    // ── E3 — Water and Marine Resources ───────────────────────────────────────

    {
      key: 'E3_own_water_consumption',
      text: 'What was your total water consumption in the most recent reporting year?',
      esrsRef: 'ESRS E3-3',
      type: 'numeric',
      unit: 'm3',
      required: true,
      guidance: 'Total water withdrawn minus water discharged. Report in cubic metres.',
    },
    {
      key: 'E3_own_water_stress_areas',
      text: 'Does your organisation operate in or source water from areas of high water stress?',
      esrsRef: 'ESRS E3-3',
      type: 'select',
      options: [
        'Yes - significant operations in water-stressed areas',
        'Yes - minor operations in water-stressed areas',
        'No',
        'Not assessed',
      ],
      required: true,
      guidance: 'Use the WRI Aqueduct Water Risk Atlas or equivalent tool to assess water stress levels.',
    },
    {
      key: 'E3_own_water_recycled_pct',
      text: 'What percentage of water used is recycled or reused?',
      esrsRef: 'ESRS E3-3',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'E3_own_discharge_quality',
      text: 'Does your organisation monitor the quality of water discharged from its operations?',
      esrsRef: 'ESRS E3-4',
      type: 'boolean',
      required: true,
      guidance: 'This includes monitoring discharge temperature, pH, chemical oxygen demand (COD), biological oxygen demand (BOD), and heavy metals.',
    },

    // ── E4 — Biodiversity and Ecosystems ──────────────────────────────────────

    {
      key: 'E4_own_near_protected_areas',
      text: 'Does your organisation operate in or adjacent to areas designated as protected or of high biodiversity value?',
      esrsRef: 'ESRS E4-1',
      type: 'select',
      options: [
        'Yes - within protected areas (e.g. Natura 2000, IUCN categories)',
        'Yes - adjacent to protected areas (within 5 km)',
        'No',
        'Not assessed',
      ],
      required: true,
      guidance: 'Includes Natura 2000 sites, UNESCO World Heritage Sites, Key Biodiversity Areas, and nationally designated protected areas.',
    },
    {
      key: 'E4_own_land_use_change',
      text: 'Has your organisation caused land-use change (e.g. deforestation, land conversion) in the most recent reporting year?',
      esrsRef: 'ESRS E4-3',
      type: 'boolean',
      required: true,
      guidance: 'Land-use change includes conversion of forests, wetlands, grasslands, or other natural habitats for commercial or industrial use.',
    },
    {
      key: 'E4_own_biodiversity_assessment',
      text: 'Has your organisation conducted a biodiversity impact assessment for its operational sites?',
      esrsRef: 'ESRS E4-4',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
    },
    {
      key: 'E4_own_species_impact',
      text: 'Are your operations known to affect IUCN Red List species or nationally protected species?',
      esrsRef: 'ESRS E4-4',
      type: 'select',
      options: [
        'Yes - mitigation measures in place',
        'Yes - under assessment',
        'No known impacts',
        'Not assessed',
      ],
      required: true,
    },

    // ── E5 — Resource Use and Circular Economy ────────────────────────────────

    {
      key: 'E5_own_total_waste',
      text: 'What was your total waste generated in the most recent reporting year?',
      esrsRef: 'ESRS E5-3',
      type: 'numeric',
      unit: 'tonnes',
      required: true,
    },
    {
      key: 'E5_own_hazardous_waste',
      text: 'How much of the total waste was classified as hazardous?',
      esrsRef: 'ESRS E5-3',
      type: 'numeric',
      unit: 'tonnes',
      required: false,
    },
    {
      key: 'E5_own_recycling_rate',
      text: 'What percentage of total waste was recycled or recovered?',
      esrsRef: 'ESRS E5-3',
      type: 'numeric',
      unit: '%',
      required: true,
      guidance: 'Include mechanical recycling, chemical recycling, composting, and energy recovery.',
    },
    {
      key: 'E5_own_waste_to_landfill',
      text: 'What percentage of total waste was sent to landfill?',
      esrsRef: 'ESRS E5-3',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'E5_own_circular_design',
      text: 'Does your organisation integrate circular economy principles into product/service design?',
      esrsRef: 'ESRS E5-5',
      type: 'select',
      options: [
        'Yes - design for durability, repairability, and recyclability',
        'Partially - some circular design principles applied',
        'No - but planning to implement',
        'Not applicable (service-based business)',
      ],
      required: true,
      guidance: 'Circular design includes designing products for longevity, easy disassembly, use of recycled materials, and take-back schemes.',
    },
    {
      key: 'E5_own_recycled_input_pct',
      text: 'What percentage of your raw material inputs come from recycled or secondary sources?',
      esrsRef: 'ESRS E5-1',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'e.g. recycled metals, recycled plastics, reclaimed materials.',
    },
    {
      key: 'E5_own_circular_targets',
      text: 'Has your organisation set targets for waste reduction, recycling, or circular economy practices?',
      esrsRef: 'ESRS E5-1',
      type: 'boolean',
      required: true,
    },
  ],
};
