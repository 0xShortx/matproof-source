import { z } from 'zod';
import type { CompanyDetails, IdentityProvider, Step } from './types';

export const STORAGE_KEY = 'onboarding_answers';

export const companyDetailsSchema = z.object({
  frameworkIds: z.array(z.string()).min(1, 'Please select at least one framework'),
  organizationName: z.string().min(2, 'Organization name must be at least 2 characters'),
  website: z.string().url('Please enter a valid URL'),
  teamSize: z
    .string()
    .min(1, 'Please enter your team size')
    .refine((val) => parseInt(val, 10) >= 1, 'Must be at least 1'),
  identityProvider: z.enum(['google-workspace', 'microsoft-365', 'other'], {
    message: 'Please select how your team signs in',
  }),
  auditDeadline: z.string().min(1, 'Please pick an option'),
  budgetBand: z.string().min(1, 'Please pick an option'),
  describe: z
    .string()
    .min(1, 'Please provide a brief overview and description of what your company does')
    .max(300, 'Description must be less than 300 characters'),
  legalAcknowledgment: z
    .boolean()
    .refine((val) => val === true, {
      message: 'You must acknowledge this disclaimer to proceed',
    }),
  industry: z.string().min(1, 'Please select your industry'),
  cSuite: z
    .array(
      z.object({
        name: z.string().min(1, 'Name is required'),
        title: z.string().min(1, 'Title is required'),
      }),
    )
    .min(1, 'Please add at least one executive'),
  reportSignatory: z.object({
    fullName: z.string().min(1, 'Full name is required'),
    jobTitle: z.string().min(1, 'Job title is required'),
    email: z.string().email('Please enter a valid email'),
  }),
  software: z.string().optional(),
  customVendors: z
    .array(
      z.object({
        name: z.string().min(1, 'Vendor name is required'),
        website: z.string().optional(),
      }),
    )
    .optional(),
  infrastructure: z.string().min(1, 'Please select your infrastructure'),
  dataTypes: z.string().min(1, 'Please select types of data you handle'),
  devices: z.string().min(1, 'Please select device types'),
  authentication: z.string().min(1, 'Please select authentication methods'),
  workLocation: z.string().min(1, 'Please select work arrangement'),
  geo: z.string().min(1, 'Please select where your data is located'),
  // Not asked any more (self-serve onboarding). Optional for old sessions.
  shipping: z.object({
    fullName: z.string().min(1, 'Full name is required'),
    address: z.string().min(1, 'Address is required'),
    // Expect E.164 format (e.g. +4915112345678). react-phone-number-input
    // produces this format when a country is selected. Basic sanity check —
    // full libphonenumber validation happens client-side as UX hint.
    phone: z
      .string()
      .min(1, 'Phone number is required')
      .regex(/^\+[1-9]\d{6,14}$/, 'Enter a valid phone number with country code'),
  }).optional(),
  // UI label; converted to ISO code on save (see POLICY_LANGUAGE_TO_ISO below).
  policyLanguage: z.enum(['English', 'Deutsch', 'Français', 'Español', 'Nederlands', 'Italiano']),
});

export const steps: Step[] = [
  {
    key: 'frameworkIds',
    question: 'Which compliance frameworks do you need?',
    placeholder: 'Select the frameworks that apply to your business',
  },
  {
    key: 'organizationName',
    question: 'What is your company name?',
    placeholder: 'e.g., Acme Inc.',
  },
  {
    key: 'website',
    question: "What's your company website?",
    placeholder: 'example.com',
    description: 'Optional. We use it to tailor your policies. You can add it later in Settings.',
    skippable: true,
  },
  {
    key: 'teamSize',
    question: 'How many employees do you have?',
    placeholder: 'e.g., 25',
    description:
      'An approximate count is fine. It sets your plan and appears in your compliance reports. You can change it later in settings.',
  },
  {
    key: 'identityProvider',
    question: 'How does your team sign in to work tools?',
    placeholder: '',
    description: 'This sets which sign-in checks we suggest first. You can connect it later.',
    options: ['google-workspace', 'microsoft-365', 'other'],
    optionLabels: {
      'google-workspace': 'Google Workspace',
      'microsoft-365': 'Microsoft 365',
      other: 'Something else',
    },
  },
  {
    key: 'auditDeadline',
    question: 'When do you need to show compliance?',
    placeholder: '',
    description: 'For example an audit, a customer request or a regulator deadline.',
    options: [
      'Within 3 months',
      'In 3 to 6 months',
      'In 6 to 12 months',
      'Later than 12 months',
      'No fixed date',
    ],
  },
  {
    key: 'budgetBand',
    question: 'What did you plan to spend on compliance this year?',
    placeholder: '',
    description: 'This helps us plan. It does not change your price.',
    options: [
      // No commas in option values: multi-select answers are comma-joined.
      'Under €5k',
      '€5k to €15k',
      '€15k to €50k',
      'Over €50k',
      'Not decided yet',
    ],
  },
  {
    key: 'describe',
    question: 'Describe your company in a few sentences',
    placeholder:
      'e.g., We are a software company that builds tools for businesses to manage their employees.',
  },
  {
    key: 'legalAcknowledgment',
    question: 'Legal Disclaimer',
    placeholder: '',
    description:
      "Matproof is a compliance automation SOFTWARE TOOL, not a law firm, and does NOT provide legal advice, tax advice, or regulatory consulting services (including no Rechtsberatung under German law). You are solely responsible for ensuring your organization's compliance with applicable laws and regulations. We strongly recommend consulting with qualified legal, compliance, and regulatory professionals regarding your specific obligations. No content generated by Matproof should be relied upon as a substitute for professional legal advice.",
  },
  {
    key: 'industry',
    question: 'What industry is your company in?',
    placeholder: 'e.g., SaaS',
    options: ['SaaS', 'FinTech', 'Healthcare', 'E-commerce', 'Education', 'Other'],
  },
  {
    key: 'cSuite',
    question: 'Who are your C-Suite executives?',
    placeholder: '',
    description:
      'These names and titles will appear in your compliance reports. You can update this in settings if it changes.',
  },
  {
    key: 'reportSignatory',
    question: 'Who will sign off on the final report?',
    placeholder: '',
    description: 'This person will be listed as the authorizing signatory on compliance reports.',
  },
  {
    key: 'devices',
    question: 'What devices do your team members use?',
    placeholder: 'e.g., Company laptops',
    options: [
      'Company-provided laptops',
      'Personal laptops',
      'Company phones',
      'Personal phones',
      'Tablets',
      'Other',
    ],
  },
  {
    key: 'authentication',
    question: 'How do your team members sign in to work tools?',
    placeholder: 'e.g., Google Workspace',
    options: ['Google Workspace', 'Microsoft 365', 'Okta', 'Auth0', 'Email/Password', 'Other'],
  },
  {
    key: 'software',
    question: 'What software do you use?',
    placeholder: 'e.g., Slack, Notion, GitHub',
    skippable: true,
    // Quick-pick common B2B tools. Users can also search via the dynamic
    // global vendor lookup for anything not listed here.
    options: [
      'Google Workspace',
      'Microsoft 365',
      'Slack',
      'Notion',
      'GitHub',
      'GitLab',
      'Jira',
      'Linear',
      'Asana',
      'Figma',
      'Zoom',
      'Salesforce',
      'HubSpot',
      'Stripe',
      'Zendesk',
      'Intercom',
      '1Password',
      'Other',
    ],
  },
  {
    key: 'workLocation',
    question: 'How does your team work?',
    placeholder: 'e.g., Remote',
    options: ['Fully remote', 'Hybrid (office + remote)', 'Office-based'],
  },
  {
    key: 'infrastructure',
    question: 'Where do you host your applications and data?',
    placeholder: 'e.g., AWS',
    // Includes EU-sovereign options (Scaleway, Hetzner, OVH) for DORA/NIS2/GDPR
    // customers who require data residency in Europe.
    options: [
      'AWS',
      'Google Cloud',
      'Microsoft Azure',
      'Scaleway',
      'Hetzner',
      'OVHcloud',
      'DigitalOcean',
      'Cloudflare',
      'Vercel',
      'Heroku',
      'Netlify',
      'Oracle Cloud',
      'IBM Cloud',
      'On-premise / self-hosted',
      'Other',
    ],
  },
  {
    key: 'dataTypes',
    question: 'What types of data do you handle?',
    placeholder: 'e.g., Customer information',
    options: [
      'Customer PII',
      'Payment information',
      'Financial data',
      'Employee data',
      'Health records',
      'Government IDs',
      'Biometric data',
      'Intellectual property',
      'Communications data',
      'Location data',
      'Other',
    ],
  },
  {
    key: 'geo',
    question: 'Where is your data located?',
    placeholder: 'e.g., North America',
    options: [
      'North America',
      'Europe (EU)',
      'United Kingdom',
      'Asia-Pacific',
      'South America',
      'Africa',
      'Middle East',
      'Australia/New Zealand',
    ],
  },
  {
    key: 'policyLanguage',
    question: 'In what language should we draft your policies and reports?',
    placeholder: '',
    description:
      'Matproof drafts your policies natively in your selected language. English is recommended for international auditors; pick your local language if your team reads in that language.',
    // Label format "English (en)" so existing string-select component renders
    // cleanly. The stored value is the ISO code (en/de/fr/es/nl/it).
    options: [
      'English',
      'Deutsch',
      'Français',
      'Español',
      'Nederlands',
      'Italiano',
    ],
  },
];

// ---------------------------------------------------------------------------
// Step groups (self-serve onboarding, plans/2026-10-28_self-onboarding-plan.md)
// ---------------------------------------------------------------------------

/** Asked in /setup and submitted with the setup form (create-organization-minimal). */
export const SETUP_STEP_KEYS = [
  'frameworkIds',
  'organizationName',
  'website',
  'teamSize',
  'identityProvider',
] as const satisfies readonly (keyof CompanyDetails)[];

/** The short /onboarding/[orgId] questions, before the connect step. */
export const ONBOARDING_QUESTION_KEYS = [
  'auditDeadline',
  'budgetBand',
] as const satisfies readonly (keyof CompanyDetails)[];

/**
 * Everything else. Not asked during onboarding any more; answered later in
 * "Complete your profile" (Settings > Context). complete-onboarding and
 * onboard-organization run with any of these missing.
 */
export const PROFILE_STEP_KEYS = [
  'describe',
  'industry',
  'cSuite',
  'reportSignatory',
  'devices',
  'authentication',
  'software',
  'workLocation',
  'infrastructure',
  'dataTypes',
  'geo',
  'policyLanguage',
] as const satisfies readonly (keyof CompanyDetails)[];

function pickSteps(keys: readonly (keyof CompanyDetails)[]): Step[] {
  return keys
    .map((key) => steps.find((step) => step.key === key))
    .filter((step): step is Step => !!step);
}

export const setupSteps: Step[] = pickSteps(SETUP_STEP_KEYS);
export const onboardingQuestionSteps: Step[] = pickSteps(ONBOARDING_QUESTION_KEYS);
export const profileSteps: Step[] = pickSteps(PROFILE_STEP_KEYS);

export const IDENTITY_PROVIDER_LABELS: Record<IdentityProvider, string> = {
  'google-workspace': 'Google Workspace',
  'microsoft-365': 'Microsoft 365',
  other: 'Something else',
};

// UI locale -> default policy language label (used when the user has not
// picked one; they can change it later in "Complete your profile").
export const LOCALE_TO_POLICY_LANGUAGE: Record<string, CompanyDetails['policyLanguage']> = {
  en: 'English',
  de: 'Deutsch',
  fr: 'Français',
  es: 'Español',
  nl: 'Nederlands',
  it: 'Italiano',
};

// Maps the human-friendly onboarding options to ISO 639-1 codes saved on the
// Organization. Keep in sync with the enum in companyDetailsSchema.
export const POLICY_LANGUAGE_TO_ISO: Record<string, 'en' | 'de' | 'fr' | 'es' | 'nl' | 'it'> = {
  English: 'en',
  Deutsch: 'de',
  'Français': 'fr',
  'Español': 'es',
  Nederlands: 'nl',
  Italiano: 'it',
};

export const welcomeText = [
  'Welcome to Matproof!',
  "Let's set up your security and compliance program. I'll help you:",
  '• Generate relevant vendors and risks for your business',
  '• Create customized security policies',
  '• Set up compliance controls',
  'Your responses will be securely stored. You can leave this page at any time, your answers will be saved.',
].join('\n\n');
