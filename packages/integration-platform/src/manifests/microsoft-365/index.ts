/**
 * Microsoft 365 Integration Manifest
 *
 * Connects to Microsoft 365 to monitor device compliance,
 * information protection policies, and security events.
 * Uses OAuth 2.0 with Microsoft Graph API.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import {
  adminMfaCheck,
  deviceComplianceCheck,
  guestAccessCheck,
  legacyAuthBlockedCheck,
  mfaAllUsersCheck,
} from './checks';

export const microsoft365Manifest: IntegrationManifest = {
  id: 'microsoft-365',
  name: 'Microsoft 365',
  description:
    'Connect Microsoft 365 to monitor device compliance, information protection, and security events.',
  category: 'Communication',
  logoUrl: getLogoDev('microsoft.com'),
  docsUrl: 'https://learn.microsoft.com/en-us/graph/api/overview',
  isActive: true,

  auth: {
    type: 'oauth2',
    config: {
      // `organizations` is Microsoft's multitenant endpoint — routes the user
      // through their own Entra ID tenant. Matches our app registration
      // (Supported account types: Multiple Entra ID tenants).
      authorizeUrl:
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize',
      tokenUrl:
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/token',
      // offline_access is what makes `supportsRefreshToken` below true in
      // practice: Microsoft issues a refresh token only when it is asked for.
      // Without it the connection dies roughly an hour after it is made.
      scopes: [
        'offline_access',
        'https://graph.microsoft.com/DeviceManagementConfiguration.Read.All',
        'https://graph.microsoft.com/InformationProtection.Read.All',
        'https://graph.microsoft.com/SecurityEvents.Read.All',
      ],
      pkce: true,
      clientAuthMethod: 'body',
      supportsRefreshToken: true,
      authorizationParams: {
        response_mode: 'query',
      },
      setupInstructions: `To configure Microsoft 365 integration:\n1. Go to Azure Portal > Microsoft Entra ID > App registrations\n2. Register a new application (or reuse existing)\n3. Under Authentication, add the callback URL as a Web redirect URI\n4. Under API permissions, add the required Microsoft Graph permissions for device management and security\n5. Create a client secret under Certificates & secrets\n6. Copy the Application (client) ID and Client Secret`,
      createAppUrl:
        'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade',
    },
  },

  baseUrl: 'https://graph.microsoft.com/v1.0',
  defaultHeaders: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },

  capabilities: ['checks'],
  // The identity checks read Microsoft Secure Score (SecurityEvents.Read.All,
  // already requested above), so they need no new admin consent.
  checks: [
    deviceComplianceCheck,
    mfaAllUsersCheck,
    adminMfaCheck,
    legacyAuthBlockedCheck,
    guestAccessCheck,
  ],
};

export default microsoft365Manifest;

// Re-export types for external use
export * from './types';
