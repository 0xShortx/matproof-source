/**
 * Gusto Integration Manifest
 *
 * Phase 2 - OAuth Based
 * Gusto is a popular payroll and HR platform in the US.
 * Great for US-based companies or companies with US employees.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const gustoManifest: IntegrationManifest = {
  id: 'gusto',
  name: 'Gusto',
  description: 'Sync employees from Gusto - payroll, benefits, and HR for US companies',
  category: 'HR & People',
  logoUrl: getLogoDev('gusto.com'),
  docsUrl: 'https://docs.gusto.com/embedded-payroll/docs/introduction',
  isActive: true,

  auth: {
    type: 'oauth2',
    config: {
      authorizeUrl: 'https://api.gusto.com/oauth/authorize',
      tokenUrl: 'https://api.gusto.com/oauth/token',
      scopes: ['employees:read', 'companies:read'],
      pkce: false,
      clientAuthMethod: 'body',
      supportsRefreshToken: true,
      setupInstructions: `To create a Gusto OAuth App:
1. Go to Gusto Developer Portal
2. Create a new application
3. Set the redirect URI to the callback URL shown below
4. Request the required scopes: employees:read, companies:read
5. Copy the Client ID and Client Secret
6. Note: Requires Gusto partnership for production access`,
      createAppUrl: 'https://dev.gusto.com/accounts/applications',
    },
  },

  baseUrl: 'https://api.gusto.com/v1',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  capabilities: ['sync'],
  checks: [],
};

export default gustoManifest;
