/**
 * Remote.com Integration Manifest
 *
 * Phase 2 - OAuth Based
 * Remote.com is a global HR platform for hiring international employees.
 * Growing fast, especially popular with EU tech companies.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';

export const remoteManifest: IntegrationManifest = {
  id: 'remote',
  name: 'Remote',
  description: 'Sync employees from Remote.com - global employment platform',
  category: 'HR & People',
  logoUrl: getLogoDev('remote.com'),
  docsUrl: 'https://remote.com/resources/api/introduction',
  isActive: true,

  auth: {
    type: 'oauth2',
    config: {
      authorizeUrl: 'https://remote.com/oauth/authorize',
      tokenUrl: 'https://remote.com/api/v1/oauth/token',
      scopes: ['read:employments', 'read:companies'],
      pkce: false,
      clientAuthMethod: 'body',
      supportsRefreshToken: true,
      setupInstructions: `To create a Remote OAuth App:
1. Log in to Remote as an admin
2. Go to Settings > Integrations > API
3. Create a new OAuth application
4. Set the redirect URI to the callback URL shown below
5. Request the required scopes
6. Copy the Client ID and Client Secret`,
      createAppUrl: 'https://employ.remote.com/settings/integrations',
    },
  },

  baseUrl: 'https://gateway.remote.com/v1',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  capabilities: ['sync'],
  checks: [],
};

export default remoteManifest;
