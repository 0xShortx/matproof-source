import type { QuestionnaireTemplate } from './types';

/**
 * Full Due Diligence Questionnaire
 *
 * Sent to HIGH-RISK suppliers who are NOT value chain capped
 * (i.e., >1,000 employees, or flagged high-risk regardless of size).
 *
 * Covers ESRS E1 (Climate), S2 (Workers in Value Chain), G1 (Business Conduct).
 * Scope 3 data IS requested here (legal for >1,000 employee suppliers).
 *
 * Legal basis:
 *   - CSRD Art. 29a — value chain information
 *   - ESRS E1-6 — GHG emissions (all scopes)
 *   - ESRS S2-1 through S2-5 — workers in value chain
 *   - ESRS G1-1 through G1-6 — business conduct
 *   - CSDDD Art. 5-7 — supply chain due diligence
 *
 * E1 — Climate Change
 * E1-1  — Transition plan and climate strategy
 * E1-4  — Climate targets
 * E1-6  — GHG emissions (Scope 1, 2, 3)
 * E1-9  — Climate-related financial risk
 *
 * S2 — Workers in Value Chain
 * S2-1  — Policies related to value chain workers
 * S2-2  — Processes for engaging with value chain workers
 * S2-3  — Processes to remediate negative impacts
 * S2-4  — Taking action on material impacts
 * S2-5  — Targets related to managing impacts
 *
 * G1 — Business Conduct
 * G1-1  — Corporate culture and business conduct policies
 * G1-2  — Management of relationships with suppliers
 * G1-3  — Prevention and detection of corruption and bribery
 * G1-4  — Confirmed incidents of corruption or bribery
 * G1-5  — Political influence and lobbying activities
 * G1-6  — Payment practices
 */
export const fullDueDiligenceTemplate: QuestionnaireTemplate = {
  type: 'full_due_diligence',
  title: 'Full ESG Due Diligence Questionnaire',
  description:
    'This comprehensive questionnaire covers all material ESRS topics relevant to your organisation as a supplier in our value chain. It follows EU CSRD/ESRS standards (E1, S2, G1). Completing this takes approximately 60 minutes.',
  esrsStandards: [
    'ESRS E1-1', 'ESRS E1-4', 'ESRS E1-6', 'ESRS E1-9',
    'ESRS S2-1', 'ESRS S2-2', 'ESRS S2-3', 'ESRS S2-4', 'ESRS S2-5',
    'ESRS G1-1', 'ESRS G1-3', 'ESRS G1-5', 'ESRS G1-6',
  ],
  estimatedMinutes: 60,
  questions: [

    // ── General ───────────────────────────────────────────────────────────────
    {
      key: 'GEN_employee_count',
      text: 'How many employees does your organisation have (full-time equivalent)?',
      esrsRef: 'ESRS 2 — BP-1',
      type: 'numeric',
      unit: 'FTE',
      required: true,
      guidance: 'Report the total headcount as of the last day of your most recent reporting period.',
    },
    {
      key: 'GEN_reporting_period',
      text: 'What is your financial reporting period (start and end date)?',
      esrsRef: 'ESRS 2 — BP-1',
      type: 'text',
      required: true,
      guidance: 'e.g. "1 January 2025 – 31 December 2025"',
    },
    {
      key: 'GEN_has_sustainability_report',
      text: 'Does your organisation publish a sustainability or ESG report?',
      esrsRef: 'ESRS 2 — BP-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'If yes, please upload the most recent report or provide a link.',
    },
    {
      key: 'GEN_has_iso14001',
      text: 'Is your organisation certified to ISO 14001 (Environmental Management System)?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
    },
    {
      key: 'GEN_has_iso45001',
      text: 'Is your organisation certified to ISO 45001 (Occupational Health & Safety)?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
    },

    // ── E1-1 — Climate strategy and transition plan ───────────────────────────
    {
      key: 'E1_has_climate_policy',
      text: 'Does your organisation have a formal climate change policy or environmental sustainability policy?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'This should be a board-approved document describing your commitment to managing climate-related impacts.',
    },
    {
      key: 'E1_has_transition_plan',
      text: 'Does your organisation have a net-zero or low-carbon transition plan aligned with the Paris Agreement (1.5°C pathway)?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'A transition plan should include decarbonisation milestones, investment commitments, and technology roadmap.',
    },
    {
      key: 'E1_sbti_committed',
      text: 'Has your organisation committed to or had its targets validated by the Science Based Targets initiative (SBTi)?',
      esrsRef: 'ESRS E1-1',
      type: 'boolean',
      required: false,
    },

    // ── E1-4 — Climate targets ────────────────────────────────────────────────
    {
      key: 'E1_ghg_reduction_target_pct',
      text: 'What is your organisation\'s GHG emission reduction target (% reduction from baseline)?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'e.g. "50% reduction by 2030 vs 2020 baseline". Leave blank if no target is set.',
    },
    {
      key: 'E1_ghg_target_year',
      text: 'What is the target year for your GHG reduction commitment?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: 'year',
      required: false,
      guidance: 'e.g. 2030 or 2050',
    },
    {
      key: 'E1_ghg_baseline_year',
      text: 'What is the baseline year for your GHG reduction target?',
      esrsRef: 'ESRS E1-4',
      type: 'numeric',
      unit: 'year',
      required: false,
    },

    // ── E1-6 — GHG emissions ──────────────────────────────────────────────────
    {
      key: 'E1_ghg_scope1_tco2e',
      text: 'What were your total direct GHG emissions (Scope 1) in the most recent reporting year? (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: true,
      guidance: 'Scope 1 = emissions from sources owned or controlled by your organisation (e.g. company vehicles, on-site boilers, process emissions). Methodology should follow GHG Protocol Corporate Standard.',
    },
    {
      key: 'E1_ghg_scope2_location_tco2e',
      text: 'What were your total indirect energy GHG emissions (Scope 2, location-based method) in the most recent year? (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: true,
      guidance: 'Scope 2 location-based = uses average grid emission factors for the country/region.',
    },
    {
      key: 'E1_ghg_scope2_market_tco2e',
      text: 'What were your total Scope 2 GHG emissions using the market-based method? (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Market-based = uses contractual instruments such as renewable energy certificates (RECs/GOs). Required under ESRS if available.',
    },
    {
      key: 'E1_ghg_scope3_total_tco2e',
      text: 'What were your total Scope 3 GHG emissions across all material categories in the most recent year? (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Scope 3 = all other indirect emissions in your value chain (15 GHG Protocol categories). Report the total if calculated. You will be asked for category-level data below.',
    },
    {
      key: 'E1_ghg_scope3_cat1_tco2e',
      text: 'Scope 3 Cat. 1 — Purchased goods and services (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Emissions from the production of goods and services you purchase.',
    },
    {
      key: 'E1_ghg_scope3_cat4_tco2e',
      text: 'Scope 3 Cat. 4 — Upstream transportation and distribution (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_ghg_scope3_cat6_tco2e',
      text: 'Scope 3 Cat. 6 — Business travel (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
    },
    {
      key: 'E1_ghg_scope3_cat11_tco2e',
      text: 'Scope 3 Cat. 11 — Use of sold products (tCO₂e)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'tCO₂e',
      required: false,
      guidance: 'Only relevant if your products are used by customers in ways that generate GHG emissions.',
    },
    {
      key: 'E1_ghg_scope3_calculation_method',
      text: 'What methodology did you use to calculate Scope 3 emissions?',
      esrsRef: 'ESRS E1-6',
      type: 'select',
      options: [
        'Spend-based (EEIO)',
        'Average activity data (DEFRA / EPA / ADEME factors)',
        'Supplier-specific primary data',
        'Hybrid (mix of methods)',
        'Not calculated',
      ],
      required: false,
    },
    {
      key: 'E1_total_energy_mwh',
      text: 'What was your total energy consumption in the most recent year? (MWh)',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: 'MWh',
      required: true,
      guidance: 'Include all energy from electricity, gas, diesel, LPG, and other sources.',
    },
    {
      key: 'E1_renewable_energy_pct',
      text: 'What percentage of your total energy consumption comes from renewable sources?',
      esrsRef: 'ESRS E1-6',
      type: 'numeric',
      unit: '%',
      required: false,
      guidance: 'Include self-generated renewable energy, PPAs, and renewable energy certificates (RECs/GOs).',
    },

    // ── E1-9 — Climate-related financial risk ─────────────────────────────────
    {
      key: 'E1_has_tcfd_assessment',
      text: 'Has your organisation conducted a climate risk assessment aligned with TCFD (Task Force on Climate-related Financial Disclosures)?',
      esrsRef: 'ESRS E1-9',
      type: 'boolean',
      required: false,
      evidenceRequested: true,
    },
    {
      key: 'E1_material_climate_risks',
      text: 'What are the most material climate-related risks to your business operations?',
      esrsRef: 'ESRS E1-9',
      type: 'multiselect',
      options: [
        'Physical risk — extreme weather events',
        'Physical risk — sea level rise / flooding',
        'Physical risk — water scarcity',
        'Transition risk — carbon pricing / taxes',
        'Transition risk — regulatory changes',
        'Transition risk — technology disruption',
        'Transition risk — market / customer preferences',
        'None identified',
      ],
      required: false,
    },

    // ── S2-1 — Policies for workers in value chain ────────────────────────────
    {
      key: 'S2_has_human_rights_policy',
      text: 'Does your organisation have a human rights policy that explicitly covers your supply chain?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'Should reference UN Guiding Principles on Business and Human Rights (UNGPs) and ILO Core Conventions.',
    },
    {
      key: 'S2_has_supplier_code_of_conduct',
      text: 'Does your organisation have a supplier code of conduct or supplier standards document?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
      guidance: 'This should set minimum requirements for your suppliers\' labour practices, health & safety, and environmental standards.',
    },
    {
      key: 'S2_no_child_labour',
      text: 'Does your organisation prohibit child labour and forced labour in its operations and supply chain?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
      guidance: 'Aligned with ILO Conventions 29, 87, 98, 100, 105, 111, 138, 182.',
    },
    {
      key: 'S2_freedom_of_association',
      text: 'Does your organisation respect workers\' rights to freedom of association and collective bargaining?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
    },
    {
      key: 'S2_living_wage_commitment',
      text: 'Does your organisation have a commitment to pay at or above the living wage across your supply chain?',
      esrsRef: 'ESRS S2-1',
      type: 'boolean',
      required: true,
      guidance: 'Living wage = enough to cover basic needs + modest savings. Differs from legal minimum wage.',
    },

    // ── S2-2 — Due diligence processes ────────────────────────────────────────
    {
      key: 'S2_conducts_supplier_audits',
      text: 'Does your organisation conduct audits or social compliance assessments of your own suppliers?',
      esrsRef: 'ESRS S2-2',
      type: 'boolean',
      required: true,
      guidance: 'e.g. SMETA (Sedex), SA8000, BSCI, or equivalent audit programmes.',
    },
    {
      key: 'S2_supplier_audit_coverage_pct',
      text: 'What percentage of your Tier 1 suppliers have been audited or assessed in the last 3 years?',
      esrsRef: 'ESRS S2-2',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'S2_has_supplier_risk_mapping',
      text: 'Has your organisation mapped the human rights and labour risks in your supply chain by geography and sector?',
      esrsRef: 'ESRS S2-2',
      type: 'boolean',
      required: true,
    },

    // ── S2-3 — Grievance mechanisms ───────────────────────────────────────────
    {
      key: 'S2_has_grievance_mechanism',
      text: 'Is there a confidential grievance or complaints mechanism accessible to workers in your value chain (not just your own employees)?',
      esrsRef: 'ESRS S2-3',
      type: 'boolean',
      required: true,
      guidance: 'This can be an anonymous whistleblower line, web portal, or ombudsperson accessible to external workers and suppliers.',
    },
    {
      key: 'S2_has_remedy_process',
      text: 'Does your organisation have a process to provide remedy to workers harmed by your business activities or supply chain?',
      esrsRef: 'ESRS S2-3',
      type: 'boolean',
      required: true,
    },

    // ── S2-4 — Quantitative KPIs ──────────────────────────────────────────────
    {
      key: 'S2_work_accidents_count',
      text: 'How many work-related accidents resulted in lost working days at your organisation in the most recent year?',
      esrsRef: 'ESRS S2-4',
      type: 'numeric',
      unit: 'incidents',
      required: false,
    },
    {
      key: 'S2_ltifr',
      text: 'What is your Lost Time Injury Frequency Rate (LTIFR)?',
      esrsRef: 'ESRS S2-4',
      type: 'numeric',
      unit: 'per million hours',
      required: false,
      guidance: 'LTIFR = (Number of lost time injuries × 1,000,000) ÷ total hours worked.',
    },
    {
      key: 'S2_female_pct',
      text: 'What percentage of your total workforce identifies as female?',
      esrsRef: 'ESRS S2-4',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'S2_female_mgmt_pct',
      text: 'What percentage of senior management roles are held by women?',
      esrsRef: 'ESRS S2-4',
      type: 'numeric',
      unit: '%',
      required: false,
    },
    {
      key: 'S2_collective_bargaining_pct',
      text: 'What percentage of your employees are covered by a collective bargaining agreement?',
      esrsRef: 'ESRS S2-4',
      type: 'numeric',
      unit: '%',
      required: false,
    },

    // ── G1-1 — Business conduct policies ─────────────────────────────────────
    {
      key: 'G1_has_code_of_ethics',
      text: 'Does your organisation have a code of ethics or code of conduct?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },
    {
      key: 'G1_has_anti_corruption_policy',
      text: 'Does your organisation have an anti-corruption and anti-bribery policy?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
      evidenceRequested: true,
    },
    {
      key: 'G1_has_competition_law_policy',
      text: 'Does your organisation have a competition law and antitrust compliance policy?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: false,
    },

    // ── G1-3 — Prevention and detection of corruption and bribery ──────────────
    {
      key: 'G1_corruption_incidents_count',
      text: 'How many confirmed incidents of corruption or bribery were recorded at your organisation in the last 3 years?',
      esrsRef: 'ESRS G1-3',
      type: 'numeric',
      unit: 'incidents',
      required: true,
      guidance: 'Include incidents involving employees, agents, or third parties acting on behalf of the company.',
    },
    {
      key: 'G1_anti_corruption_training_pct',
      text: 'What percentage of your employees have completed anti-corruption training in the last 2 years?',
      esrsRef: 'ESRS G1-3',
      type: 'numeric',
      unit: '%',
      required: false,
    },

    // ── G1-5 — Political influence and lobbying activities ────────────────────
    {
      key: 'G1_is_registered_lobbyist',
      text: 'Is your organisation registered in the EU Transparency Register or any national lobbying register?',
      esrsRef: 'ESRS G1-5',
      type: 'boolean',
      required: false,
    },

    // ── G1-6 — Payment practices ──────────────────────────────────────────────
    {
      key: 'G1_average_payment_days',
      text: 'What is your average payment period to suppliers (days)?',
      esrsRef: 'ESRS G1-6',
      type: 'numeric',
      unit: 'days',
      required: false,
      guidance: 'Under EU Late Payment Directive, the standard is 30 days (max 60 days by agreement).',
    },
    {
      key: 'G1_has_whistleblower_channel',
      text: 'Is there a confidential reporting channel (whistleblower line) available to employees and suppliers?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
      guidance: 'Required under EU Whistleblower Protection Directive (2019/1937) for organisations with 50+ employees.',
    },
    {
      key: 'G1_data_breach_incidents',
      text: 'Has your organisation experienced any material data security breaches reported to a Data Protection Authority in the last 3 years?',
      esrsRef: 'ESRS G1-1',
      type: 'boolean',
      required: true,
    },
  ],
};
