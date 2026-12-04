/**
 * Microsoft Entra ID Integration Manifest
 *
 * Connects to Microsoft Entra ID (formerly Azure AD) to monitor
 * identity governance, conditional access policies, and directory security.
 * Uses OAuth 2.0 with Microsoft Graph API.
 */

import type { IntegrationManifest } from '../../types';
import { getLogoDev } from '../../logo-dev';
import { mfaRegistrationCheck, conditionalAccessCheck } from './checks';

export const entraIdManifest: IntegrationManifest = {
  id: 'entra-id',
  name: 'Microsoft Entra ID',
  description:
    'Connect Microsoft Entra ID to monitor identity governance, conditional access policies, and directory security.',
  category: 'Identity & Access',
  logoUrl: getLogoDev('microsoft.com'),
  docsUrl: 'https://learn.microsoft.com/en-us/graph/api/overview',
  isActive: true,

  auth: {
    type: 'oauth2',
    config: {
      // `organizations` is Microsoft's multitenant endpoint — it accepts any
      // Entra ID tenant and routes the user through their own tenant's login.
      // This matches our app registration (Supported account types: Multiple
      // Entra ID tenants). No per-customer tenant ID configuration needed.
      authorizeUrl:
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize',
      tokenUrl:
        'https://login.microsoftonline.com/organizations/oauth2/v2.0/token',
      // One scope per endpoint the checks actually call, plus offline_access.
      //
      // offline_access is not optional: Microsoft returns a refresh token ONLY
      // when it is requested. Without it the connection holds an access token
      // that expires after roughly an hour, every later check run fails with
      // 401, and nothing can renew it — the customer sees an integration that
      // works once and is dead the next morning.
      //
      // Directory.Read.All and IdentityRiskyUser.Read.All were requested and
      // never used. Both need an administrator's consent for the whole tenant,
      // and IdentityRiskyUser.Read.All additionally needs Entra ID P2, so
      // asking for them turned a two-endpoint integration into a consent
      // dialogue that a cautious administrator refuses.
      scopes: [
        'offline_access',
        // GET /users
        'https://graph.microsoft.com/User.Read.All',
        // GET /identity/conditionalAccess/policies
        'https://graph.microsoft.com/Policy.Read.All',
        // GET /reports/authenticationMethods/userRegistrationDetails
        'https://graph.microsoft.com/AuditLog.Read.All',
      ],
      pkce: true,
      clientAuthMethod: 'body',
      supportsRefreshToken: true,
      authorizationParams: {
        response_mode: 'query',
        // No `prompt=consent`. It forces the consent screen on EVERY sign-in,
        // even after an administrator has granted tenant-wide consent. For a
        // non-administrator that screen is "Approval required", so the user
        // files a new admin consent request each time and can never connect.
        // Cyberfy's admin approved on 2026-09-15; on 2026-09-25 Roman (not an
        // admin) still got "Anforderung ausstehend" and AADSTS65004.
        //
        // Without it Microsoft skips consent once the tenant grant exists, and
        // an administrator who connects first still sees the consent screen
        // with "Consent on behalf of your organization".
      },
      setupInstructions: `Microsoft Entra ID setup\n\nWho has to do this: a Global Administrator, or a Privileged Role Administrator. The permissions below are tenant-wide, so no other account can approve them.\n\n1. Sign in to the Azure portal > Microsoft Entra ID > App registrations.\n2. Register a new application. Under "Supported account types" pick "Accounts in any organizational directory".\n3. Under Authentication, add the callback URL shown below as a Web redirect URI.\n4. Under API permissions, add these delegated Microsoft Graph permissions, then click "Grant admin consent":\n   - User.Read.All (read the user list)\n   - Policy.Read.All (read conditional access policies)\n   - AuditLog.Read.All (read the MFA registration report)\n   - offline_access (keep the connection alive after the first hour)\n5. Under Certificates & secrets, create a client secret.\n6. Copy the Application (client) ID and the client secret into the fields below.\n7. Assign the account that connects Matproof one of these Entra roles: Reports Reader, Security Reader, Security Administrator or Global Reader. Microsoft rejects the MFA registration report with 403 for every other account, even after admin consent.`,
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
  checks: [mfaRegistrationCheck, conditionalAccessCheck],
};

export default entraIdManifest;

// Re-export types for external use
export * from './types';
