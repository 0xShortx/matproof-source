/**
 * BambooHR Integration Manifest
 *
 * Phase 1 - API Key Based (Easy to integrate)
 * BambooHR is a popular HR platform for SMBs.
 * Uses Basic Auth with API key.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const bamboohrManifest: IntegrationManifest = {
  id: 'bamboohr',
  name: 'BambooHR',
  description: 'Sync employees and track onboarding/offboarding from BambooHR',
  category: 'HR & People',
  logoUrl: getLogoDev('bamboohr.com'),
  docsUrl: 'https://documentation.bamboohr.com/reference/get-employee',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      in: 'header',
      name: 'Authorization',
      // BambooHR uses Basic Auth with API key as username and 'x' as password
      // The credential should be base64 encoded
      prefix: 'Basic ',
    },
  },

  // Base URL includes subdomain placeholder, handled at runtime
  baseUrl: 'https://api.bamboohr.com/api/gateway.php',
  defaultHeaders: {
    Accept: 'application/json',
  },

  credentialFields: [
    {
      id: 'subdomain',
      label: 'Company Subdomain',
      type: 'text',
      placeholder: 'your-company',
      helpText:
        'Your BambooHR subdomain (e.g., if your URL is acme.bamboohr.com, enter "acme")',
      required: true,
    },
    {
      id: 'api_key',
      label: 'API Key',
      type: 'password',
      placeholder: 'Enter your BambooHR API key',
      helpText: 'Generate an API key from BambooHR Settings > API Keys',
      required: true,
    },
  ],

  // Variables for configuring the integration
  variables: [
    {
      id: 'subdomain',
      label: 'Company Subdomain',
      type: 'text',
      required: true,
      helpText: 'Your BambooHR company subdomain',
    },
  ],

  capabilities: ['sync'],
  checks: [],
};

export default bamboohrManifest;
