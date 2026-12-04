import type { QuestionnaireTemplate } from './types';

/**
 * Communities & Consumers Questionnaire (ESRS S3 + S4)
 *
 * Covers social impacts on affected communities and end consumers.
 * Sent when S3 (Affected Communities) or S4 (Consumers and End-Users)
 * are identified as material topics in the Double Materiality Assessment.
 *
 * Coverage:
 *   ESRS S3-1  Policies related to affected communities
 *   ESRS S3-2  Processes for engaging with affected communities
 *   ESRS S3-3  Processes to remediate negative impacts on communities
 *   ESRS S3-4  Targets related to affected communities
 *   ESRS S3-5  Impacts, risks and opportunities related to affected communities
 *   ESRS S4-1  Policies related to consumers and end-users
 *   ESRS S4-2  Processes for engaging with consumers
 *   ESRS S4-3  Processes to remediate negative impacts on consumers
 *   ESRS S4-4  Targets related to consumers and end-users
 *   ESRS S4-5  Impacts, risks and opportunities related to consumers
 */
export const communitiesConsumersTemplate: QuestionnaireTemplate = {
  type: 'communities_consumers',
  title: 'Communities & Consumers Impact Assessment',
  description:
    'This questionnaire assesses your organisation\'s impacts on affected communities (ESRS S3) and consumers/end-users (ESRS S4). It covers community engagement, land rights, product safety, data privacy, and grievance mechanisms. Completing this takes approximately 25 minutes.',
  esrsStandards: [
    'ESRS S3-1', 'ESRS S3-2', 'ESRS S3-3', 'ESRS S3-4', 'ESRS S3-5',
    'ESRS S4-1', 'ESRS S4-2', 'ESRS S4-3', 'ESRS S4-4', 'ESRS S4-5',
  ],
  estimatedMinutes: 25,
  questions: [

    // ── S3 — Affected Communities ─────────────────────────────────────────────

    // S3-1 Policies
    {
      key: 'S3_1_has_community_policy',
      text: 'Does your organisation have a policy addressing impacts on affected communities?',
      esrsRef: 'ESRS S3-1',
      type: 'boolean',
      required: true,
      guidance: 'This includes policies on community engagement, social impact management, or responsible site operations.',
      evidenceRequested: true,
    },
    {
      key: 'S3_1_policy_covers_indigenous',
      text: 'Does your community policy explicitly address indigenous peoples and their rights?',
      esrsRef: 'ESRS S3-1',
      type: 'boolean',
      required: true,
      guidance: 'Relevant where operations are located near or on indigenous lands. Aligned with UN Declaration on the Rights of Indigenous Peoples (UNDRIP).',
    },

    // S3-2 Engagement processes
    {
      key: 'S3_2_community_engagement_process',
      text: 'Does your organisation have a formal process for engaging with affected communities before, during, and after operations?',
      esrsRef: 'ESRS S3-2',
      type: 'boolean',
      required: true,
      guidance: 'e.g. community consultations, public hearings, environmental/social impact assessments with community participation.',
    },
    {
      key: 'S3_2_fpic_process',
      text: 'Where applicable, does your organisation obtain Free, Prior and Informed Consent (FPIC) from indigenous communities?',
      esrsRef: 'ESRS S3-2',
      type: 'select',
      options: [
        'Yes - FPIC is standard practice',
        'Partially - FPIC is applied in some cases',
        'No - but we plan to implement FPIC',
        'Not applicable - no operations near indigenous lands',
      ],
      required: true,
    },
    {
      key: 'S3_2_land_rights_due_diligence',
      text: 'Does your organisation conduct due diligence on land rights and land tenure before acquiring or developing land?',
      esrsRef: 'ESRS S3-2',
      type: 'boolean',
      required: true,
      guidance: 'This includes verifying legal ownership, customary land rights, and potential displacement of communities.',
    },

    // S3-3 Remediation
    {
      key: 'S3_3_grievance_mechanism',
      text: 'Is there a grievance mechanism available to affected communities to raise concerns about your operations?',
      esrsRef: 'ESRS S3-3',
      type: 'boolean',
      required: true,
      guidance: 'e.g. a community hotline, ombudsperson, or formal complaints process accessible to local residents.',
      evidenceRequested: true,
    },
    {
      key: 'S3_3_grievances_received',
      text: 'How many community grievances or complaints were received in the most recent reporting year?',
      esrsRef: 'ESRS S3-3',
      type: 'numeric',
      unit: 'complaints',
      required: false,
      guidance: 'Include all formal and informal complaints from community members or local organisations.',
    },
    {
      key: 'S3_3_grievances_resolved',
      text: 'What percentage of community grievances were resolved within the reporting period?',
      esrsRef: 'ESRS S3-3',
      type: 'numeric',
      unit: '%',
      required: false,
    },

    // S3-4/S3-5 Environmental impact on communities
    {
      key: 'S3_5_environmental_impact_assessed',
      text: 'Has your organisation assessed the environmental impacts of its operations on surrounding communities?',
      esrsRef: 'ESRS S3-5',
      type: 'boolean',
      required: true,
      guidance: 'e.g. air quality, water pollution, noise, soil contamination affecting nearby residents.',
    },
    {
      key: 'S3_5_local_employment_policy',
      text: 'Does your organisation have a policy or practice to prioritise local employment and economic contribution in communities where you operate?',
      esrsRef: 'ESRS S3-5',
      type: 'boolean',
      required: false,
      guidance: 'e.g. local hiring targets, procurement from local suppliers, community development funds.',
    },
    {
      key: 'S3_4_community_targets',
      text: 'Has your organisation set measurable targets related to affected communities (e.g. reduce complaints, increase local employment)?',
      esrsRef: 'ESRS S3-4',
      type: 'boolean',
      required: false,
    },
    {
      key: 'S3_4_community_targets_description',
      text: 'If yes, please describe the community-related targets and their timeframes.',
      esrsRef: 'ESRS S3-4',
      type: 'text',
      required: false,
    },

    // ── S4 — Consumers and End-Users ──────────────────────────────────────────

    // S4-1 Policies
    {
      key: 'S4_1_has_product_safety_policy',
      text: 'Does your organisation have a product safety and quality policy?',
      esrsRef: 'ESRS S4-1',
      type: 'boolean',
      required: true,
      guidance: 'This includes policies on product testing, quality assurance, safety certifications, and recall procedures.',
      evidenceRequested: true,
    },
    {
      key: 'S4_1_product_recalls_count',
      text: 'How many product recalls or safety incidents occurred in the most recent reporting year?',
      esrsRef: 'ESRS S4-1',
      type: 'numeric',
      unit: 'incidents',
      required: false,
    },
    {
      key: 'S4_1_data_privacy_policy',
      text: 'Does your organisation have a data privacy policy covering consumer/end-user personal data?',
      esrsRef: 'ESRS S4-1',
      type: 'boolean',
      required: true,
      guidance: 'Aligned with GDPR, or equivalent data protection regulation in your jurisdiction.',
      evidenceRequested: true,
    },
    {
      key: 'S4_1_data_breaches_count',
      text: 'How many data breaches affecting consumer data occurred in the most recent reporting year?',
      esrsRef: 'ESRS S4-1',
      type: 'numeric',
      unit: 'breaches',
      required: false,
    },
    {
      key: 'S4_1_cybersecurity_framework',
      text: 'Which cybersecurity framework does your organisation follow for consumer data protection?',
      esrsRef: 'ESRS S4-1',
      type: 'select',
      options: [
        'ISO 27001 certified',
        'SOC 2 Type II',
        'NIST Cybersecurity Framework',
        'Internal framework (not externally certified)',
        'No formal framework',
      ],
      required: true,
    },

    // S4-2 Engagement
    {
      key: 'S4_2_responsible_marketing_policy',
      text: 'Does your organisation have a responsible marketing and advertising policy?',
      esrsRef: 'ESRS S4-2',
      type: 'boolean',
      required: true,
      guidance: 'This covers truthful advertising, no misleading claims, age-appropriate marketing, and greenwashing prevention.',
    },
    {
      key: 'S4_2_accessibility_measures',
      text: 'Does your organisation take measures to ensure product/service accessibility for persons with disabilities?',
      esrsRef: 'ESRS S4-2',
      type: 'select',
      options: [
        'Yes - products/services meet accessibility standards (e.g. WCAG, EN 301 549)',
        'Partially - some accessibility measures in place',
        'No - but we plan to implement accessibility measures',
        'Not applicable',
      ],
      required: true,
    },
    {
      key: 'S4_2_inclusivity_approach',
      text: 'Describe how your organisation ensures inclusivity in its products or services.',
      esrsRef: 'ESRS S4-2',
      type: 'text',
      required: false,
      guidance: 'e.g. multi-language support, cultural sensitivity reviews, pricing accessibility for lower-income groups.',
    },

    // S4-3 Remediation
    {
      key: 'S4_3_consumer_complaint_mechanism',
      text: 'Does your organisation have a formal consumer complaint or feedback mechanism?',
      esrsRef: 'ESRS S4-3',
      type: 'boolean',
      required: true,
      guidance: 'e.g. customer service hotline, online complaint form, consumer ombudsperson.',
    },
    {
      key: 'S4_3_complaints_received',
      text: 'How many consumer complaints were received in the most recent reporting year?',
      esrsRef: 'ESRS S4-3',
      type: 'numeric',
      unit: 'complaints',
      required: false,
    },
    {
      key: 'S4_3_complaint_resolution_rate',
      text: 'What percentage of consumer complaints were resolved within the reporting period?',
      esrsRef: 'ESRS S4-3',
      type: 'numeric',
      unit: '%',
      required: false,
    },

    // S4-4/S4-5 Targets and impacts
    {
      key: 'S4_4_consumer_targets',
      text: 'Has your organisation set measurable targets related to consumer welfare (e.g. reduce complaints, improve product safety metrics)?',
      esrsRef: 'ESRS S4-4',
      type: 'boolean',
      required: false,
    },
    {
      key: 'S4_5_consumer_health_impact',
      text: 'Has your organisation assessed the health and safety impacts of its products/services on end-users?',
      esrsRef: 'ESRS S4-5',
      type: 'boolean',
      required: true,
      guidance: 'This includes product lifecycle health impact assessments, adverse event monitoring, and post-market surveillance.',
    },
  ],
};
