/**
 * Deel Integration Manifest
 *
 * Phase 2 - OAuth Based
 * Deel is the leading global HR platform for remote teams and contractors.
 * Popular with EU companies for managing international workforce.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const deelManifest: IntegrationManifest = {
  id: 'deel',
  name: 'Deel',
  description: 'Sync employees and contractors from Deel - global HR for remote teams',
  category: 'HR & People',
  logoUrl: getLogoDev('deel.com'),
  docsUrl: 'https://developer.deel.com/docs/getting-started',
  isActive: true,

  auth: {
    type: 'oauth2',
    config: {
      authorizeUrl: 'https://app.deel.com/oauth2/authorize',
      tokenUrl: 'https://auth.deel.com/oauth2/token',
      scopes: ['openid', 'contracts:read', 'people:read'],
      pkce: true,
      clientAuthMethod: 'body',
      supportsRefreshToken: true,
      setupInstructions: `To create a Deel OAuth App:
1. Log in to Deel as an admin
2. Go to Integrations > API & OAuth
3. Create a new OAuth application
4. Set the redirect URI to the callback URL shown below
5. Request the required scopes: contracts:read, people:read
6. Copy the Client ID and Client Secret`,
      createAppUrl: 'https://app.deel.com/integrations',
    },
  },

  baseUrl: 'https://api.deel.com/rest/v2',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  capabilities: ['sync'],
  checks: [],
};

export default deelManifest;
