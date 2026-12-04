import type { QuestionnaireTemplate } from './types';

/**
 * VSME Basic Module Questionnaire (B1–B11)
 *
 * For suppliers with <1,000 employees — "value chain capped" entities.
 * Per VSME Basic Module (EC Recommendation, 30 July 2025).
 *
 * Key legal point:
 *   Companies subject to CSRD CANNOT ask value chain capped suppliers
 *   for more information than what is covered in the VSME Basic Module.
 *   Scope 3 is NOT required in VSME Basic.
 *
 * B1 — General basis for preparation
 * B2 — Climate change
 * B3 — Energy
 * B4 — Pollution
 * B5 — Water
 * B6 — Biodiversity
 * B7 — Workforce
 * B8 — Business conduct
 * B9 — Own workforce working conditions
 * B10 — Equal treatment and opportunities
 * B11 — Social and human rights
 */
export const vsmeBasicTemplate: QuestionnaireTemplate = {
  type: 'vsme_basic',
  title: 'VSME Sustainability Questionnaire (Basic Module)',
  description:
    'This questionnaire follows the EU Voluntary SME Standard (VSME) Basic Module (B1–B11). As an organisation with fewer than 1,000 employees, you are only required to provide information covered in this module. Completing this takes approximately 30 minutes.',
  esrsStandards: ['VSME B1', 'VSME B2', 'VSME B3', 'VSME B4', 'VSME B5', 'VSME B6', 'VSME B7', 'VSME B8', 'VSME B9', 'VSME B10', 'VSME B11'],
  estimatedMinutes: 30,
  questions: [
    // ── B1 — General basis ────────────────────────────────────────────────────
    {
      key: 'B1_reporting_period',
      text: 'What is your financial reporting period (start and end date)?',
      esrsRef: 'VSME B1',
      type: 'text',
      required: true,
      guidance: 'e.g. "1 January 2025 – 31 December 2025"',
    },
    {
      key: 'B1_employee_count',
      text: 'How many employees does your organisation have (full-time equivalent)?',
      esrsRef: 'VSME B1',
      type: 'numeric',
      unit: 'FTE',
      required: true,
    },
    {
      key: 'B1_primary_sector',
      text: 'What is your organisation\'s primary business sector?',
      esrsRef: 'VSME B1',
      type: 'text',
      required: true,
      guidance: 'Describe your main activity, e.g. "Manufacturing – metal components", "IT services – software development".',
    },

    // ── B2 — Climate change ───────────────────────────────────────────────────
    {
      key: 'B2_total_energy_mwh',
      text: 'What was your total energy consumption in the most recent year? (MWh)',
      esrsRef: 'VSME B2',
      type: 'numeric',
      unit: 'MWh',
      required: false,
      guidance: 'Include all energy from electricity, gas, diesel, and other sources. If unknown, provide your best estimate.',
    },
    {
      key: 'B2_renewable_pct',
      text: 'What percentage of your energy consumption comes from renewable sources?',
      esrsRef: 'VSME B2',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'B2_ghg_scope1_tco2e',
      text: 'What were your total direct GHG emissions (Scope 1) in the most recent year? (tCO₂e)',
      esrsRef: 'VSME B2',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Scope 1 = emissions from sources owned or controlled by your organisation. Leave blank if not measured — energy data is sufficient for VSME Basic.',
    },
    {
      key: 'B2_ghg_scope2_tco2e',
      text: 'What were your total indirect energy GHG emissions (Scope 2) in the most recent year? (tCO₂e)',
      esrsRef: 'VSME B2',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Scope 2 = emissions from purchased electricity, heat, and steam.',
    },
    {
      key: 'B2_has_climate_target',
      text: 'Does your organisation have a target to reduce GHG emissions?',
      esrsRef: 'VSME B2',
      type: 'boolean',
      required: true,
    },

    // ── B3 — Energy ───────────────────────────────────────────────────────────
    {
      key: 'B3_has_energy_efficiency_measures',
      text: 'Has your organisation implemented any energy efficiency measures in the last 3 years?',
      esrsRef: 'VSME B3',
      type: 'boolean',
      required: true,
      guidance: 'e.g. LED lighting, insulation, energy management system, heat recovery.',
    },

    // ── B4 — Pollution ────────────────────────────────────────────────────────
    {
      key: 'B4_has_pollution_incidents',
      text: 'Has your organisation had any significant pollution incidents (to air, water, or soil) in the last 3 years?',
      esrsRef: 'VSME B4',
      type: 'boolean',
      required: true,
    },
    {
      key: 'B4_hazardous_waste_tonnes',
      text: 'What was your total hazardous waste generated in the most recent year? (tonnes)',
      esrsRef: 'VSME B4',
      type: 'numeric',
      unit: 'tonnes',
      required: false,
    },

    // ── B5 — Water ────────────────────────────────────────────────────────────
    {
      key: 'B5_water_consumption_m3',
      text: 'What was your total water consumption in the most recent year? (m³)',
      esrsRef: 'VSME B5',
      type: 'numeric',
      unit: 'm³',
      required: false,
      guidance: 'Include water from all sources (municipal supply, groundwater, surface water).',
    },

    // ── B6 — Biodiversity ─────────────────────────────────────────────────────
    {
      key: 'B6_near_sensitive_area',
      text: 'Do any of your operations take place in or near areas of high biodiversity sensitivity (e.g. protected areas, Natura 2000 sites)?',
      esrsRef: 'VSME B6',
      type: 'boolean',
      required: true,
    },

    // ── B7 — Workforce ────────────────────────────────────────────────────────
    {
      key: 'B7_permanent_employees',
      text: 'How many of your employees are on permanent (open-ended) contracts?',
      esrsRef: 'VSME B7',
      type: 'numeric',
      unit: 'employees',
      required: true,
    },
    {
      key: 'B7_female_pct',
      text: 'What percentage of your total workforce identifies as female?',
      esrsRef: 'VSME B7',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'B7_work_related_accidents',
      text: 'How many work-related accidents resulted in lost working days in the most recent year?',
      esrsRef: 'VSME B7',
      type: 'numeric',
      unit: 'incidents',
      required: false,
    },

    // ── B8 — Business conduct ─────────────────────────────────────────────────
    {
      key: 'B8_has_anti_corruption_policy',
      text: 'Does your organisation have an anti-corruption and anti-bribery policy?',
      esrsRef: 'VSME B8',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },
    {
      key: 'B8_corruption_incidents',
      text: 'Has your organisation had any confirmed incidents of corruption or bribery in the last 3 years?',
      esrsRef: 'VSME B8',
      type: 'boolean',
      required: true,
    },
    {
      key: 'B8_data_breach_incidents',
      text: 'Has your organisation experienced any material data security breaches in the last 3 years?',
      esrsRef: 'VSME B8',
      type: 'boolean',
      required: true,
    },

    // ── B9 — Own workforce working conditions ──────────────────────────────────
    {
      key: 'B9_pays_living_wage',
      text: 'Does your organisation pay all employees at or above the living wage for your region?',
      esrsRef: 'VSME B9',
      type: 'boolean',
      required: true,
      guidance: 'Living wage differs from the legal minimum wage. Refer to the Living Wage Foundation or local equivalents.',
    },
    {
      key: 'B9_has_collective_bargaining',
      text: 'Are any of your employees covered by a collective bargaining agreement?',
      esrsRef: 'VSME B9',
      type: 'boolean',
      required: true,
    },

    // ── B10 — Equal treatment ─────────────────────────────────────────────────
    {
      key: 'B10_has_dei_policy',
      text: 'Does your organisation have a written diversity, equity, and inclusion (DEI) policy?',
      esrsRef: 'VSME B10',
      type: 'boolean',
      required: true,
    },
    {
      key: 'B10_gender_pay_gap_pct',
      text: 'What is your organisation\'s gender pay gap (mean hourly pay difference between male and female employees)?',
      esrsRef: 'VSME B10',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'Positive value = men earn more. Negative = women earn more. Leave blank if not measured.',
    },

    // ── B11 — Social and human rights ─────────────────────────────────────────
    {
      key: 'B11_has_human_rights_policy',
      text: 'Does your organisation have a human rights policy?',
      esrsRef: 'VSME B11',
      type: 'boolean',
      required: true,
      guidance: 'Should reference the UN Guiding Principles on Business and Human Rights and the ILO Core Conventions.',
      evidenceRequested: true,
    },
    {
      key: 'B11_no_child_labour',
      text: 'Does your organisation have controls in place to prevent child labour and forced labour?',
      esrsRef: 'VSME B11',
      type: 'boolean',
      required: true,
    },
  ],
};
