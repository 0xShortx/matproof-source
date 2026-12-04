export type CSuiteEntry = {
  name: string;
  title: string;
};

export type ReportSignatory = {
  fullName: string;
  jobTitle: string;
  email: string;
};

export type CustomVendor = {
  name: string;
  website?: string;
};

export type IdentityProvider = 'google-workspace' | 'microsoft-365' | 'other';

export type CompanyDetails = {
  frameworkIds: string[];
  organizationName: string;
  website: string;
  // Collected in /setup (self-serve flow). The setup action stores teamSize as
  // Organization.employeeCount and identityProvider as Organization.identityProvider.
  teamSize: string;
  identityProvider: IdentityProvider;
  // Short /onboarding questions.
  auditDeadline: string;
  budgetBand: string;
  describe: string;
  legalAcknowledgment: boolean;
  industry: string;
  cSuite: CSuiteEntry[];
  reportSignatory: ReportSignatory;
  devices: string;
  authentication: string;
  workLocation: string;
  infrastructure: string;
  dataTypes: string;
  software?: string;
  customVendors?: CustomVendor[];
  geo: string;
  // No longer asked (self-serve onboarding removed it). Kept optional so
  // in-flight sessions with a saved answer still type-check.
  shipping?: {
    fullName: string;
    address: string;
    phone: string;
  };
  // Language for generated policies and reports. Stored as the human-friendly
  // label during onboarding (matches the picker UI); converted to ISO 639-1
  // (en/de/fr/es/nl/it) when saving to the Organization via complete-onboarding.
  policyLanguage: 'English' | 'Deutsch' | 'Français' | 'Español' | 'Nederlands' | 'Italiano';
};

export type ChatBubble = {
  type: 'system' | 'user';
  text: string;
  key?: keyof CompanyDetails;
  isEditing?: boolean;
};

export type Step = {
  key: keyof CompanyDetails;
  question: string;
  placeholder: string;
  options?: string[];
  // Display labels for options whose stored value is a machine key
  // (e.g. identityProvider stores 'google-workspace', shows 'Google Workspace').
  optionLabels?: Record<string, string>;
  description?: string;
  skippable?: boolean;
};
