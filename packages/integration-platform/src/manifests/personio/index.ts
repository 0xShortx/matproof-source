/**
 * Personio Integration Manifest
 *
 * Phase 1 - API Key Based (Easy to integrate)
 * Personio is the leading HR platform in Germany/EU.
 * Perfect for DORA compliance - GDPR-native.
 * Uses Client ID + Client Secret for API authentication.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const personioManifest: IntegrationManifest = {
  id: 'personio',
  name: 'Personio',
  description: 'Sync employees from Personio - the leading HR platform in Germany and EU',
  category: 'HR & People',
  logoUrl: getLogoDev('personio.de'),
  docsUrl: 'https://developer.personio.de/reference/introduction',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      // Personio uses Bearer token obtained from client credentials
      in: 'header',
      name: 'Authorization',
      prefix: 'Bearer ',
    },
  },

  baseUrl: 'https://api.personio.de/v1',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'clientId',
      label: 'Client ID',
      type: 'text',
      placeholder: 'Enter your Personio Client ID',
      helpText: 'From Personio Settings > Integrations > API credentials',
      required: true,
    },
    {
      id: 'clientSecret',
      label: 'Client Secret',
      type: 'password',
      placeholder: 'Enter your Personio Client Secret',
      helpText: 'The secret associated with your Client ID',
      required: true,
    },
  ],

  capabilities: ['sync'],
  checks: [],
};

export default personioManifest;
