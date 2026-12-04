/**
 * GitHub Integration Manifest
 *
 * This integration connects to GitHub to monitor repository security,
 * branch protection, and organization settings.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { branchProtectionCheck } from './checks/branch-protection';
import { dependabotCheck } from './checks/dependabot';
import { sanitizedInputsCheck } from './checks/sanitized-inputs';
import { twoFactorAuthCheck } from './checks/two-factor-auth';

export const manifest: IntegrationManifest = {
  id: 'github',
  name: 'GitHub',
  description:
    'Connect GitHub to monitor repository security, branch protection, and organization settings.',
  category: 'Development',
  logoUrl: getLogoDev('github.com'),
  docsUrl: 'https://docs.matproof.com/integrations/github',

  // API configuration for ctx.fetch helper
  baseUrl: 'https://api.github.com',
  defaultHeaders: {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Matproof-Integration',
  },

  auth: {
    type: 'oauth2',
    config: {
      authorizeUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      scopes: ['read:org', 'repo', 'read:user'],
      pkce: false,
      clientAuthMethod: 'body',
      revoke: {
        // Revoke the *grant* (app authorization), not just a single token.
        // This forces GitHub to show a fresh authorization flow on reconnect.
        url: 'https://api.github.com/applications/{CLIENT_ID}/grant',
        method: 'DELETE',
        auth: 'basic',
        body: 'json',
        tokenField: 'access_token',
      },
      // GitHub tokens don't expire - they're valid until revoked
      supportsRefreshToken: false,
      authorizationParams: {
        allow_signup: 'false',
      },
      setupInstructions: `To create a GitHub OAuth App:
1. Go to GitHub Settings > Developer settings > OAuth Apps
2. Click "New OAuth App"
3. Set "Application name" to something descriptive (e.g., "Matproof Integration")
4. Set "Homepage URL" to your application URL
5. Set "Authorization callback URL" to the callback URL shown below
6. Click "Register application"
7. Copy the Client ID
8. Generate and copy a Client Secret`,
      createAppUrl: 'https://github.com/settings/developers',
    },
  },

  capabilities: ['checks'],

  // Compliance checks that run daily and can auto-complete tasks
  checks: [branchProtectionCheck, dependabotCheck, sanitizedInputsCheck, twoFactorAuthCheck],

  isActive: true,
};

export default manifest;

// Re-export types for external use
export * from './types';
