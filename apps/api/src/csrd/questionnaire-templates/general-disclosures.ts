import type { QuestionnaireTemplate } from './types';

/**
 * General Disclosures Questionnaire (ESRS 2)
 *
 * Covers the cross-cutting ESRS 2 disclosure requirements that apply to
 * ALL undertakings regardless of materiality assessment results.
 * Collects information on governance, strategy, business model, and the
 * process used to identify material impacts, risks, and opportunities.
 *
 * Coverage:
 *   ESRS 2 BP-1   General basis for preparation
 *   ESRS 2 BP-2   Disclosures in relation to specific circumstances
 *   ESRS 2 GOV-1  Board composition and sustainability oversight
 *   ESRS 2 GOV-2  Sustainability-related expertise on board
 *   ESRS 2 GOV-3  Integration in incentive schemes
 *   ESRS 2 GOV-4  Due diligence statement
 *   ESRS 2 SBM-1  Strategy and business model
 *   ESRS 2 SBM-2  Interests and views of stakeholders
 *   ESRS 2 SBM-3  Material impacts, risks and opportunities
 *   ESRS 2 IRO-1  Process for identifying material IROs
 *   ESRS 2 IRO-2  Disclosure requirements in ESRS covered by sustainability statement
 */
export const generalDisclosuresTemplate: QuestionnaireTemplate = {
  type: 'general_disclosures',
  title: 'ESRS 2 General Disclosures',
  description:
    'This questionnaire collects cross-cutting information required under ESRS 2 (General Disclosures). It covers governance, strategy, business model, stakeholder engagement, and the process used to identify material sustainability topics. Completing this takes approximately 20 minutes.',
  esrsStandards: [
    'ESRS 2 BP-1', 'ESRS 2 BP-2',
    'ESRS 2 GOV-1', 'ESRS 2 GOV-2', 'ESRS 2 GOV-3', 'ESRS 2 GOV-4',
    'ESRS 2 SBM-1', 'ESRS 2 SBM-2', 'ESRS 2 SBM-3',
    'ESRS 2 IRO-1', 'ESRS 2 IRO-2',
  ],
  estimatedMinutes: 20,
  questions: [

    // ── BP-1 — General basis for preparation ──────────────────────────────────

    {
      key: 'BP1_reporting_boundary',
      text: 'What is the reporting boundary for your sustainability statement?',
      esrsRef: 'ESRS 2 BP-1',
      type: 'select',
      options: [
        'Consolidated group (all subsidiaries)',
        'Parent company only',
        'Partial consolidation (selected entities)',
        'Individual entity',
      ],
      required: true,
      guidance: 'The reporting boundary should align with the financial reporting consolidation scope per ESRS 2 BP-1.',
    },
    {
      key: 'BP1_reporting_period',
      text: 'What is your sustainability reporting period?',
      esrsRef: 'ESRS 2 BP-1',
      type: 'select',
      options: [
        'Calendar year (Jan-Dec)',
        'Financial year (differs from calendar year)',
      ],
      required: true,
    },

    // ── BP-2 — Specific circumstances ─────────────────────────────────────────

    {
      key: 'BP2_estimation_methods',
      text: 'Does your sustainability reporting rely on estimates or assumptions for any material data points?',
      esrsRef: 'ESRS 2 BP-2',
      type: 'boolean',
      required: true,
      guidance: 'If yes, you should describe the estimation methodology and level of uncertainty in your sustainability statement.',
    },
    {
      key: 'BP2_estimation_description',
      text: 'If yes, briefly describe the key areas where estimation or judgement was applied.',
      esrsRef: 'ESRS 2 BP-2',
      type: 'text',
      required: false,
      guidance: 'e.g. GHG Scope 3 estimates based on spend-based method, employee survey response extrapolation.',
    },

    // ── GOV-1 — Board composition and sustainability oversight ────────────────

    {
      key: 'GOV1_board_sustainability_oversight',
      text: 'Does your board of directors (or equivalent governing body) have oversight of sustainability matters?',
      esrsRef: 'ESRS 2 GOV-1',
      type: 'boolean',
      required: true,
      guidance: 'This includes having sustainability as a standing board agenda item or a dedicated sustainability committee.',
    },
    {
      key: 'GOV1_board_size',
      text: 'How many members are on your board of directors (or equivalent governing body)?',
      esrsRef: 'ESRS 2 GOV-1',
      type: 'numeric',
      unit: 'members',
      required: true,
    },
    {
      key: 'GOV1_sustainability_committee',
      text: 'Is there a dedicated sustainability or ESG committee at board level?',
      esrsRef: 'ESRS 2 GOV-1',
      type: 'boolean',
      required: true,
    },

    // ── GOV-2 — Sustainability expertise ──────────────────────────────────────

    {
      key: 'GOV2_board_sustainability_expertise',
      text: 'How many board members have sustainability-related expertise or experience?',
      esrsRef: 'ESRS 2 GOV-2',
      type: 'numeric',
      unit: 'members',
      required: true,
      guidance: 'Include members with professional background in ESG, climate science, social responsibility, or sustainability reporting.',
    },
    {
      key: 'GOV2_sustainability_training',
      text: 'Does the board receive regular training or briefings on sustainability topics?',
      esrsRef: 'ESRS 2 GOV-2',
      type: 'select',
      options: [
        'Yes - at least annually',
        'Yes - ad hoc basis',
        'No - but planned',
        'No',
      ],
      required: true,
    },

    // ── GOV-3 — Integration in incentive schemes ─────────────────────────────

    {
      key: 'GOV3_sustainability_incentives',
      text: 'Are sustainability-related performance metrics integrated into executive or board remuneration/incentive schemes?',
      esrsRef: 'ESRS 2 GOV-3',
      type: 'boolean',
      required: true,
      guidance: 'e.g. GHG reduction targets linked to bonus payments, ESG score as part of variable compensation.',
    },
    {
      key: 'GOV3_incentive_metrics',
      text: 'If yes, which sustainability metrics are linked to incentives?',
      esrsRef: 'ESRS 2 GOV-3',
      type: 'multiselect',
      options: [
        'GHG emission reduction targets',
        'Renewable energy share',
        'Diversity and inclusion targets',
        'Health and safety metrics',
        'ESG rating improvement',
        'Circular economy targets',
        'Other sustainability KPIs',
      ],
      required: false,
    },

    // ── GOV-4 — Due diligence statement ───────────────────────────────────────

    {
      key: 'GOV4_due_diligence_process',
      text: 'Does your organisation conduct sustainability due diligence across its value chain?',
      esrsRef: 'ESRS 2 GOV-4',
      type: 'boolean',
      required: true,
      guidance: 'Aligned with OECD Due Diligence Guidance for Responsible Business Conduct and UN Guiding Principles on Business and Human Rights.',
      evidenceRequested: true,
    },

    // ── SBM-1 — Strategy and business model ───────────────────────────────────

    {
      key: 'SBM1_business_model_description',
      text: 'Briefly describe your business model, including key products/services, markets served, and main revenue sources.',
      esrsRef: 'ESRS 2 SBM-1',
      type: 'text',
      required: true,
      guidance: 'This helps us understand the context of your sustainability impacts and dependencies.',
    },
    {
      key: 'SBM1_sustainability_strategy',
      text: 'Does your organisation have a documented sustainability strategy?',
      esrsRef: 'ESRS 2 SBM-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },

    // ── SBM-2 — Stakeholder engagement ────────────────────────────────────────

    {
      key: 'SBM2_stakeholder_engagement',
      text: 'Does your organisation have a formal stakeholder engagement process for sustainability topics?',
      esrsRef: 'ESRS 2 SBM-2',
      type: 'boolean',
      required: true,
      guidance: 'This includes regular engagement with employees, investors, customers, suppliers, communities, regulators, and civil society.',
    },
    {
      key: 'SBM2_stakeholder_groups',
      text: 'Which stakeholder groups are regularly engaged on sustainability matters?',
      esrsRef: 'ESRS 2 SBM-2',
      type: 'multiselect',
      options: [
        'Employees and worker representatives',
        'Investors and shareholders',
        'Customers and consumers',
        'Suppliers and business partners',
        'Local communities',
        'Regulators and government bodies',
        'NGOs and civil society',
        'Academia and research institutions',
      ],
      required: false,
    },

    // ── SBM-3 — Material IROs ─────────────────────────────────────────────────

    {
      key: 'SBM3_material_impacts_identified',
      text: 'Has your organisation identified its material sustainability impacts, risks, and opportunities (IROs)?',
      esrsRef: 'ESRS 2 SBM-3',
      type: 'boolean',
      required: true,
    },

    // ── IRO-1 — Process for identifying IROs ──────────────────────────────────

    {
      key: 'IRO1_dma_conducted',
      text: 'Has your organisation conducted a Double Materiality Assessment (DMA)?',
      esrsRef: 'ESRS 2 IRO-1',
      type: 'boolean',
      required: true,
      guidance: 'The DMA assesses both impact materiality (your effects on people/planet) and financial materiality (sustainability risks/opportunities affecting your finances).',
      evidenceRequested: true,
    },
    {
      key: 'IRO1_dma_methodology',
      text: 'Which methodology was used for the DMA?',
      esrsRef: 'ESRS 2 IRO-1',
      type: 'select',
      options: [
        'EFRAG implementation guidance',
        'GRI-based assessment',
        'Proprietary methodology',
        'Third-party consultant methodology',
        'Not yet conducted',
      ],
      required: false,
    },

    // ── IRO-2 — ESRS coverage ─────────────────────────────────────────────────

    {
      key: 'IRO2_esrs_topics_material',
      text: 'Which ESRS topical standards have been identified as material for your organisation?',
      esrsRef: 'ESRS 2 IRO-2',
      type: 'multiselect',
      options: [
        'E1 - Climate Change',
        'E2 - Pollution',
        'E3 - Water and Marine Resources',
        'E4 - Biodiversity and Ecosystems',
        'E5 - Resource Use and Circular Economy',
        'S1 - Own Workforce',
        'S2 - Workers in the Value Chain',
        'S3 - Affected Communities',
        'S4 - Consumers and End-Users',
        'G1 - Business Conduct',
      ],
      required: false,
      guidance: 'Select all ESRS topical standards that your DMA has identified as material.',
    },
  ],
};
