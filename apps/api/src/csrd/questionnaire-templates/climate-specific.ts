import type { QuestionnaireTemplate } from './types';

/**
 * Climate-Specific Deep Dive Questionnaire
 *
 * Sent to HIGH-EMITTING suppliers or suppliers in carbon-intensive sectors
 * where E1 (Climate Change) is assessed as a material ESRS topic.
 *
 * This questionnaire goes deeper than the Full Due Diligence questionnaire
 * on climate data quality — requiring science-based targets, granular
 * Scope 3 breakdowns, and physical/transition risk assessments.
 *
 * Trigger conditions:
 *   - Sector: energy, transport, manufacturing, construction, agriculture
 *   - Scope 1+2 > 5,000 tCO₂e (flag as high-emitter)
 *   - DMA assessment marks E1 as material for this supplier
 *
 * Coverage:
 *   ESRS E1-1  Transition plan
 *   ESRS E1-2  Climate-related policies
 *   ESRS E1-3  Actions and resources
 *   ESRS E1-4  Targets
 *   ESRS E1-5  Energy
 *   ESRS E1-6  GHG emissions (detailed Scope 3 by category)
 *   ESRS E1-7  GHG removals
 *   ESRS E1-8  Internal carbon pricing
 *   ESRS E1-9  Climate-related financial risk exposure
 */
export const climateSpecificTemplate: QuestionnaireTemplate = {
  type: 'climate_specific',
  title: 'Climate & GHG Emissions Deep Dive',
  description:
    'This questionnaire collects detailed climate data required under ESRS E1. It is sent to organisations in high-emitting sectors or where climate change has been identified as a material topic. Completing this takes approximately 45 minutes.',
  esrsStandards: [
    'ESRS E1-1', 'ESRS E1-2', 'ESRS E1-3', 'ESRS E1-4',
    'ESRS E1-5', 'ESRS E1-6', 'ESRS E1-7', 'ESRS E1-8', 'ESRS E1-9',
  ],
  estimatedMinutes: 45,
  questions: [

    // ── E1-1 — Transition plan ────────────────────────────────────────────────
    {
      key: 'E1_1_has_transition_plan',
      text: 'Does your organisation have a formal low-carbon transition plan?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'A transition plan describes how the organisation intends to transition to a net-zero or low-carbon business model. It should include milestones, investments, and technology roadmap.',
    },
    {
      key: 'E1_1_transition_plan_aligned_1_5c',
      text: 'Is your transition plan aligned with a 1.5°C Paris Agreement pathway?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: false,
      guidance: 'e.g. validated by SBTi, aligned with IEA Net Zero 2050 scenario.',
    },
    {
      key: 'E1_1_sbti_status',
      text: 'What is the status of your Science Based Targets initiative (SBTi) commitment?',
      esrsRef: 'ESRS E1-1',
      type: 'select',
      options: [
        'Targets validated by SBTi',
        'Committed to SBTi (targets in development)',
        'Exploring SBTi alignment',
        'Not pursuing SBTi',
      ],
      required: true,
    },
    {
      key: 'E1_1_board_climate_accountability',
      text: 'Is climate change a board-level agenda item with defined accountability?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      guidance: 'e.g. a board member, committee, or C-suite role with explicit climate change responsibility.',
    },

    // ── E1-2 — Policies ───────────────────────────────────────────────────────
    {
      key: 'E1_2_has_climate_policy',
      text: 'Does your organisation have a board-approved climate change policy?',
      esrsRef: 'ESRS E1-2',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },
    {
      key: 'E1_2_climate_policy_scope',
      text: 'What does your climate policy cover?',
      esrsRef: 'ESRS E1-2',
      type: 'multiselect',
      options: [
        'Scope 1 emissions reduction',
        'Scope 2 emissions reduction (electricity procurement)',
        'Scope 3 emissions reduction',
        'Climate risk management',
        'Carbon offsetting / removals',
        'Supplier climate requirements',
        'Employee travel and commuting',
      ],
      required: false,
    },

    // ── E1-3 — Actions and resource allocation ────────────────────────────────
    {
      key: 'E1_3_capex_climate_eur',
      text: 'What was your total capital expenditure on climate-related investments in the most recent year? (EUR)',
      esrsRef: 'ESRS E1-3',
      type: 'numeric',
      unit: 'EUR',
      required: false,
      guidance: 'Include investments in renewable energy, energy efficiency, electric vehicle fleet, and other low-carbon infrastructure.',
    },
    {
      key: 'E1_3_key_climate_actions',
      text: 'What are the key actions your organisation is taking to reduce GHG emissions?',
      esrsRef: 'ESRS E1-3',
      type: 'multiselect',
      options: [
        'Switching to renewable electricity (PPA / RECs)',
        'On-site renewable energy generation',
        'Building energy efficiency upgrades',
        'Electrification of vehicle fleet',
        'Process efficiency improvements',
        'Supplier engagement programme',
        'Carbon offsets / voluntary carbon credits',
        'Product redesign / circular economy',
        'Employee behaviour change programmes',
      ],
      required: false,
    },

    // ── E1-4 — Targets ────────────────────────────────────────────────────────
    {
      key: 'E1_4_scope1_reduction_target_pct',
      text: 'What is your Scope 1 absolute GHG reduction target (% vs baseline)?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'e.g. -50% by 2030 vs 2019 baseline. Leave blank if no target.',
    },
    {
      key: 'E1_4_scope2_reduction_target_pct',
      text: 'What is your Scope 2 absolute GHG reduction target (% vs baseline)?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'E1_4_scope3_reduction_target_pct',
      text: 'What is your Scope 3 absolute GHG reduction target (% vs baseline)?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'E1_4_net_zero_target_year',
      text: 'What is your target year for achieving net-zero emissions?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: 'year',
      required: false,
      guidance: 'e.g. 2040 or 2050. Net-zero requires reducing all emissions to near-zero and neutralising any residual emissions.',
    },

    // ── E1-5 — Energy ─────────────────────────────────────────────────────────
    {
      key: 'E1_5_total_energy_mwh',
      text: 'What was your total energy consumption in the most recent reporting year? (MWh)',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: 'MWh',
      required: true,
    },
    {
      key: 'E1_5_electricity_mwh',
      text: 'Of your total energy, how much was electricity? (MWh)',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: 'MWh',
      required: false,
    },
    {
      key: 'E1_5_renewable_electricity_mwh',
      text: 'How much of your electricity came from renewable sources? (MWh)',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: 'MWh',
      required: false,
      guidance: 'Include self-generated renewables, PPAs, and renewable energy certificates (RECs / GOs). Backed by guarantees of origin.',
    },
    {
      key: 'E1_5_fossil_fuel_mwh',
      text: 'How much of your energy came from fossil fuel sources (gas, oil, coal)? (MWh)',
      esrsRef: 'ESRS E1-5',
      type: 'numeric',
      unit: 'MWh',
      required: false,
    },
    {
      key: 'E1_5_energy_intensity',
      text: 'What is your energy intensity (MWh per unit of revenue or production)?',
      esrsRef: 'ESRS E1-5',
      type: 'text',
      required: false,
      guidance: 'e.g. "0.045 MWh per EUR 1,000 revenue" or "2.3 MWh per tonne of product". Specify the denominator.',
    },

    // ── E1-6 — GHG emissions (detailed) ──────────────────────────────────────
    {
      key: 'E1_6_scope1_tco2e',
      text: 'Total Scope 1 GHG emissions — most recent reporting year (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: true,
      guidance: 'Must include CO₂, CH₄, N₂O, HFCs, PFCs, SF₆, NF₃. Use GWP100 factors from IPCC AR6.',
    },
    {
      key: 'E1_6_scope1_biogenic_tco2e',
      text: 'Of which, Scope 1 biogenic CO₂ emissions (tCO₂)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂',
      required: false,
      guidance: 'Biogenic CO₂ (from burning biomass) must be reported separately from fossil CO₂ under ESRS.',
    },
    {
      key: 'E1_6_scope2_location_tco2e',
      text: 'Total Scope 2 GHG emissions (location-based) — most recent year (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: true,
    },
    {
      key: 'E1_6_scope2_market_tco2e',
      text: 'Total Scope 2 GHG emissions (market-based) — most recent year (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_total_tco2e',
      text: 'Total Scope 3 GHG emissions across all categories — most recent year (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat1_tco2e',
      text: 'Scope 3 Cat. 1 — Purchased goods and services (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat2_tco2e',
      text: 'Scope 3 Cat. 2 — Capital goods (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat3_tco2e',
      text: 'Scope 3 Cat. 3 — Fuel- and energy-related activities (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Upstream emissions from extraction, production, and transportation of fuels and energy used.',
    },
    {
      key: 'E1_6_scope3_cat4_tco2e',
      text: 'Scope 3 Cat. 4 — Upstream transportation and distribution (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat5_tco2e',
      text: 'Scope 3 Cat. 5 — Waste generated in operations (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat6_tco2e',
      text: 'Scope 3 Cat. 6 — Business travel (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat7_tco2e',
      text: 'Scope 3 Cat. 7 — Employee commuting (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat11_tco2e',
      text: 'Scope 3 Cat. 11 — Use of sold products (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_cat12_tco2e',
      text: 'Scope 3 Cat. 12 — End-of-life treatment of sold products (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_6_scope3_material_categories',
      text: 'Which Scope 3 categories are material for your business (>40% of total Scope 3 or explicitly identified in your DMA)?',
      esrsRef: 'ESRS E1-6',
      type: 'multiselect',
      options: [
        'Cat. 1 — Purchased goods and services',
        'Cat. 2 — Capital goods',
        'Cat. 3 — Fuel and energy-related activities',
        'Cat. 4 — Upstream transport',
        'Cat. 5 — Waste',
        'Cat. 6 — Business travel',
        'Cat. 7 — Employee commuting',
        'Cat. 8 — Upstream leased assets',
        'Cat. 9 — Downstream transport',
        'Cat. 10 — Processing of sold products',
        'Cat. 11 — Use of sold products',
        'Cat. 12 — End-of-life treatment',
        'Cat. 13 — Downstream leased assets',
        'Cat. 14 — Franchises',
        'Cat. 15 — Investments',
        'None identified as material',
      ],
      required: false,
    },
    {
      key: 'E1_6_ghg_intensity',
      text: 'What is your GHG emissions intensity (tCO₂e per unit of revenue or production)?',
      esrsRef: 'ESRS E1-6',
      type: 'text',
      required: false,
      guidance: 'e.g. "0.042 tCO₂e per EUR 1,000 revenue" or "1.8 tCO₂e per tonne of product". Specify the denominator.',
    },
    {
      key: 'E1_6_ghg_protocol_followed',
      text: 'Does your GHG inventory follow the GHG Protocol Corporate Standard?',
      esrsRef: 'ESRS E1-6',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'ESRS E1-6 requires the GHG Protocol as the primary methodology.',
    },
    {
      key: 'E1_6_third_party_verified',
      text: 'Has your GHG inventory been verified by a third party?',
      esrsRef: 'ESRS E1-6',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
      guidance: 'e.g. limited or reasonable assurance under ISAE 3410 or ISO 14064-3. ISSA 5000 requires assurance from December 2026.',
    },

    // ── E1-7 — GHG removals ───────────────────────────────────────────────────
    {
      key: 'E1_7_carbon_removals_tco2e',
      text: 'How many tonnes of CO₂ were removed or sequestered by your organisation in the most recent year? (tCO₂)',
      esrsRef: 'ESRS E1-7',
      type: 'numeric',
      unit: 'tCO₂',
      required: false,
      guidance: 'Include engineered removals (BECCS, DACCS) and natural removals (afforestation, soil carbon). Must be separately reported from emission reductions.',
    },
    {
      key: 'E1_7_carbon_credits_purchased',
      text: 'Did your organisation purchase any voluntary carbon credits (offsets) in the most recent year?',
      esrsRef: 'ESRS E1-7',
      type: 'boolean',
      required: false,
      guidance: 'ESRS requires offsets to be disclosed separately from genuine emission reductions and not counted toward net-zero claims without clear labelling.',
    },
    {
      key: 'E1_7_carbon_credits_tco2e',
      text: 'If yes, how many voluntary carbon credits were purchased? (tCO₂e)',
      esrsRef: 'ESRS E1-7',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },

    // ── E1-8 — Internal carbon pricing ────────────────────────────────────────
    {
      key: 'E1_8_has_internal_carbon_price',
      text: 'Does your organisation use an internal carbon price for investment decisions?',
      esrsRef: 'ESRS E1-8',
      type: 'boolean',
      required: false,
      guidance: 'An internal carbon price applies a cost per tonne of CO₂e to evaluate projects and capital allocation.',
    },
    {
      key: 'E1_8_carbon_price_eur_per_tco2e',
      text: 'If yes, what is your internal carbon price? (EUR per tCO₂e)',
      esrsRef: 'ESRS E1-8',
      type: 'numeric',
      unit: 'EUR/tCO₂e',
      required: false,
      guidance: 'The IEA Net Zero 2050 pathway implies ~$130/tCO₂e by 2030 for advanced economies.',
    },

    // ── E1-9 — Climate-related financial risk ─────────────────────────────────
    {
      key: 'E1_9_tcfd_disclosure',
      text: 'Does your organisation publish TCFD-aligned climate risk disclosures?',
      esrsRef: 'ESRS E1-9',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
    },
    {
      key: 'E1_9_physical_risk_exposure',
      text: 'What physical climate risks have you identified as material to your operations?',
      esrsRef: 'ESRS E1-9',
      type: 'multiselect',
      options: [
        'Extreme heat / heatwaves',
        'Flooding (river, coastal, surface water)',
        'Water stress / drought',
        'Extreme cold / frost',
        'High winds / hurricanes',
        'Wildfires',
        'Sea level rise',
        'Permafrost thaw',
        'None identified as material',
      ],
      required: false,
    },
    {
      key: 'E1_9_transition_risk_exposure',
      text: 'What transition climate risks have you identified as material?',
      esrsRef: 'ESRS E1-9',
      type: 'multiselect',
      options: [
        'Carbon pricing / EU ETS exposure',
        'New emission regulations',
        'Energy cost increases',
        'Stranded assets risk',
        'Customer demand shift to low-carbon products',
        'Reputational risk from emissions',
        'Supply chain disruption from climate policies',
        'None identified as material',
      ],
      required: false,
    },
    {
      key: 'E1_9_climate_risk_financial_impact_eur',
      text: 'What is the estimated financial impact of your most material climate risk over the next 5 years? (EUR)',
      esrsRef: 'ESRS E1-9',
      type: 'numeric',
      unit: 'EUR',
      required: false,
      guidance: 'Approximate order of magnitude is sufficient (e.g. <€1M, €1M–10M, €10M–100M, >€100M). Required for ISSA 5000 assurance preparation.',
    },
  ],
};
