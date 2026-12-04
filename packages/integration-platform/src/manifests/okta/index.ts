/**
 * Okta Integration Manifest
 *
 * Connects to Okta to monitor identity and access management,
 * user lifecycle, and security policies.
 * Uses SSWS API token authentication.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { mfaEnforcementCheck, inactiveUsersCheck } from './checks';

export const oktaManifest: IntegrationManifest = {
  id: 'okta',
  name: 'Okta',
  description:
    'Connect Okta to monitor identity and access management, user lifecycle, and security policies.',
  category: 'Identity & Access',
  logoUrl: getLogoDev('okta.com', { format: 'png' }),
  docsUrl: 'https://developer.okta.com/docs/reference/',
  isActive: true,

  auth: {
    type: 'api_key',
    config: {
      in: 'header',
      name: 'Authorization',
      prefix: 'SSWS ',
    },
  },

  baseUrl: '',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  credentialFields: [
    {
      id: 'oktaDomain',
      label: 'Okta Domain URL',
      type: 'url',
      placeholder: 'https://your-org.okta.com',
      helpText: 'Your Okta organization URL (e.g. https://your-org.okta.com)',
      required: true,
    },
    {
      id: 'apiToken',
      label: 'API Token',
      type: 'password',
      placeholder: '',
      helpText:
        'Create a token in Okta Admin Console under Security > API > Tokens',
      required: true,
    },
  ],

  capabilities: ['checks'],
  checks: [mfaEnforcementCheck, inactiveUsersCheck],
};

export default oktaManifest;

// Re-export types for external use
export * from './types';
