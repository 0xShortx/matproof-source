/**
 * Factorial Integration Manifest
 *
 * Phase 1 - API Key Based (Easy to integrate)
 * Factorial is an all-in-one HR software popular in EU/Spain.
 * Uses API key authentication.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const factorialManifest: IntegrationManifest = {
  id: 'factorial',
  name: 'Factorial',
  description: 'Sync employees from Factorial - all-in-one HR software for SMBs',
  category: 'HR & People',
  logoUrl: getLogoDev('factorialhr.com'),
  docsUrl: 'https://apidoc.factorialhr.com/docs',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      in: 'header',
      name: 'x-api-key',
    },
  },

  baseUrl: 'https://api.factorialhr.com/api/v1',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'api_key',
      label: 'API Key',
      type: 'password',
      placeholder: 'Enter your Factorial API key',
      helpText: 'Generate an API key from Factorial Settings > API Keys',
      required: true,
    },
  ],

  capabilities: ['sync'],
  checks: [],
};

export default factorialManifest;
