/**
 * Integration definitions for the integrations directory
 *
 * SCALING STRATEGY:
 * - Integrations organized by category in separate files
 * - Each category file stays < 500 lines for LLM-friendliness
 * - Import and merge here for single source of truth
 * - Easy to add new integrations category-by-category
 */

import { aiIntegrations } from './categories/ai';
import { cloudIntegrations } from './categories/cloud';
import { communicationIntegrations } from './categories/communication';
import { developmentIntegrations } from './categories/development';
import { hrIntegrations } from './categories/hr';
import { identityIntegrations } from './categories/identity';
import { infrastructureIntegrations } from './categories/infrastructure';
import { monitoringIntegrations } from './categories/monitoring';

export interface CredentialFieldDefinition {
  id: string;
  label: string;
  type: 'text' | 'password' | 'url';
  placeholder?: string;
  helpText?: string;
  required?: boolean;
}

export interface Integration {
  id: string;
  name: string;
  domain: string;
  description: string;
  category: IntegrationCategory;
  examplePrompts: string[];
  setupHint?: string;
  popular?: boolean;
  /** Optional credential fields for AI Agent cards that need API keys */
  credentialFields?: CredentialFieldDefinition[];
}

export type IntegrationCategory =
  | 'Identity & Access'
  | 'HR & People'
  | 'Cloud Security'
  | 'Development'
  | 'Communication'
  | 'Monitoring'
  | 'Infrastructure'
  | 'AI Providers';

/**
 * All integrations - merged from category files
 * Total integrations will grow as we add more categories
 */
export const INTEGRATIONS: Integration[] = [
  ...aiIntegrations,
  ...identityIntegrations,
  ...hrIntegrations,
  ...cloudIntegrations,
  ...developmentIntegrations,
  ...communicationIntegrations,
  ...monitoringIntegrations,
  ...infrastructureIntegrations,
];

export const CATEGORIES: IntegrationCategory[] = [
  'AI Providers',
  'Identity & Access',
  'HR & People',
  'Cloud Security',
  'Development',
  'Communication',
  'Monitoring',
  'Infrastructure',
];
