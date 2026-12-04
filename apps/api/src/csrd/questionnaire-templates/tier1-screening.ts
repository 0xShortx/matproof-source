import type { QuestionnaireTemplate } from './types';

/**
 * Tier 1 Screening Questionnaire
 *
 * Quick 10-question pre-screening sent to ALL suppliers.
 * Purpose: Identify high-risk suppliers that need full due diligence.
 * Covers: Basic E1 (climate), S2 (labour), G1 (governance) indicators.
 *
 * Value chain cap: Safe to send to all suppliers including <1,000 employees.
 * VSME Basic Module B1 questions are included here.
 */
export const tier1ScreeningTemplate: QuestionnaireTemplate = {
  type: 'tier1_screening',
  title: 'Supplier ESG Pre-Screening',
  description:
    'A short 10-question screening to help us understand your sustainability profile. This takes approximately 10 minutes to complete.',
  esrsStandards: ['ESRS E1', 'ESRS S2', 'ESRS G1', 'VSME B1'],
  estimatedMinutes: 10,
  questions: [
    // ── E1 — Climate ──────────────────────────────────────────────────────────
    {
      key: 'E1_has_climate_policy',
      text: 'Does your organisation have a climate change or environmental policy?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      guidance: 'This includes any written commitment to reducing greenhouse gas emissions or managing environmental impacts.',
      evidenceRequested: true,
    },
    {
      key: 'E1_ghg_scope1_known',
      text: 'Do you measure your direct greenhouse gas emissions (Scope 1)?',
      esrsRef: 'ESRS E1-6',
      type: 'boolean',
      required: true,
      guidance: 'Scope 1 = emissions from sources owned or controlled by your organisation (e.g. company vehicles, on-site boilers).',
    },
    {
      key: 'E1_ghg_scope1_tco2e',
      text: 'If yes, what were your total Scope 1 GHG emissions in the most recent reporting year?',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Report in metric tonnes CO₂ equivalent. Leave blank if not measured.',
    },
    {
      key: 'E1_net_zero_target',
      text: 'Does your organisation have a net-zero or carbon reduction target?',
      esrsRef: 'ESRS E1-4',
      type: 'boolean',
      required: true,
    },

    // ── S2 — Workers in Value Chain ───────────────────────────────────────────
    {
      key: 'S2_has_human_rights_policy',
      text: 'Does your organisation have a human rights policy that covers your own workforce and supply chain?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
      guidance: 'Aligned with UN Guiding Principles on Business and Human Rights and ILO Core Conventions.',
      evidenceRequested: true,
    },
    {
      key: 'S2_no_forced_labour',
      text: 'Does your organisation have controls in place to prevent forced labour and child labour in your operations and supply chain?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
    },
    {
      key: 'S2_has_grievance_mechanism',
      text: 'Is there a grievance or complaints mechanism available to workers in your value chain?',
      esrsRef: 'ESRS S2-3',
      type: 'boolean',
      required: true,
      guidance: 'This can be an anonymous whistleblower line, an ombudsperson, or a formal complaints process accessible to external workers.',
    },
    {
      key: 'S2_employee_count',
      text: 'How many employees does your organisation have (full-time equivalent)?',
      esrsRef: 'VSME B1',
      type: 'numeric',
      unit: 'FTE',
      required: true,
      guidance: 'This determines which sustainability reporting requirements apply to your organisation. Organisations with fewer than 1,000 employees may provide simplified responses.',
    },

    // ── G1 — Business Conduct ─────────────────────────────────────────────────
    {
      key: 'G1_has_anti_corruption_policy',
      text: 'Does your organisation have an anti-corruption and anti-bribery policy?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },
    {
      key: 'G1_has_whistleblower_channel',
      text: 'Is there a confidential reporting channel (whistleblower line) available to employees?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
      guidance: 'Required under EU Whistleblower Protection Directive (2019/1937) for organisations with 50+ employees.',
    },
  ],
};
