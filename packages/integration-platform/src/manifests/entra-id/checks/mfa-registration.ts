/**
 * Entra ID MFA Registration Check
 *
 * Verifies that all enabled users have registered for MFA via
 * the Microsoft Graph authentication methods registration details API.
 * DORA Article 9 requires strong authentication for ICT systems.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';
import { fetchAllGraphPages } from '../graph';
import type { EntraIdUser } from '../types';

interface UserRegistrationDetails {
  id: string;
  userPrincipalName: string;
  userDisplayName: string;
  isMfaRegistered: boolean;
  isMfaCapable: boolean;
  methodsRegistered: string[];
  userPreferredMethodForSecondaryAuthentication?: string | null;
}

/**
 * Microsoft rejects the registration report for any account that does not hold
 * one of these roles, even after tenant-wide admin consent. It is the single
 * most common reason this check fails on a fresh connection, and a bare
 * "HTTP 403" gives the customer nothing to act on.
 */
const REPORT_ROLE_REMEDIATION = [
  'The account that connected Matproof needs one of these Microsoft Entra roles:',
  '  - Reports Reader',
  '  - Security Reader',
  '  - Security Administrator',
  '  - Global Reader',
  '',
  'Admin consent alone is not enough — Microsoft checks the role as well.',
  '1. Go to Microsoft Entra ID > Roles and administrators.',
  '2. Open "Reports Reader" and assign the connecting account.',
  '3. Reconnect the integration in Matproof, then run the check again.',
].join('\n');

export const mfaRegistrationCheck: IntegrationCheck = {
  id: 'mfa_registration',
  name: 'MFA Registration',
  description:
    'Verify that all enabled Entra ID users have registered for Multi-Factor Authentication (DORA Art. 9)',
  taskMapping: TASK_TEMPLATES.twoFactorAuth,
  defaultSeverity: 'high',

  run: async (ctx) => {
    ctx.log('Starting Entra ID MFA registration check');

    // Fetch enabled users
    let users: EntraIdUser[];
    let usersTruncated: boolean;
    try {
      const page = await fetchAllGraphPages<EntraIdUser>(
        ctx,
        '/users?$select=id,displayName,userPrincipalName,accountEnabled&$filter=accountEnabled eq true&$top=999',
      );
      users = page.items;
      usersTruncated = page.truncated;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch Entra ID users',
        description: `Could not retrieve users from Microsoft Graph: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'entra-id',
        severity: 'high',
        remediation:
          'Verify the app registration has the User.Read.All Microsoft Graph permission and that an administrator has granted consent for the tenant.',
        evidence: { error: errorMsg },
      });
      return;
    }

    ctx.log(`Found ${users.length} enabled users`);

    if (usersTruncated) {
      ctx.warn(
        'Entra ID returned more users than this check reads in one run; the result covers the users listed below only',
      );
    }

    if (users.length === 0) {
      ctx.pass({
        title: 'No enabled users found',
        description: 'No enabled users were found in Entra ID to check MFA registration.',
        resourceType: 'organization',
        resourceId: 'entra-id',
        evidence: { userCount: 0 },
      });
      return;
    }

    // One report call for the whole tenant, not one per user.
    //
    // The previous version called /reports/.../userRegistrationDetails/{id}
    // inside the user loop. A 500-user tenant meant 500 sequential Graph calls:
    // minutes of wall clock, Graph throttling at 429, and — when the account
    // lacked the Reports Reader role — 500 identical "cannot verify" findings
    // burying the one fact that mattered.
    let registrations: UserRegistrationDetails[];
    let registrationsTruncated: boolean;
    try {
      const page = await fetchAllGraphPages<UserRegistrationDetails>(
        ctx,
        '/reports/authenticationMethods/userRegistrationDetails?$top=999',
      );
      registrations = page.items;
      registrationsTruncated = page.truncated;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Cannot read the Entra ID MFA registration report',
        description: `Microsoft Graph refused the authentication methods registration report, so MFA registration could not be verified for any of the ${users.length} enabled users. ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'entra-id',
        severity: 'high',
        remediation: REPORT_ROLE_REMEDIATION,
        evidence: { error: errorMsg, enabledUserCount: users.length },
      });
      return;
    }

    if (registrationsTruncated) {
      ctx.warn(
        'Entra ID returned more registration records than this check reads in one run',
      );
    }

    const registrationById = new Map(registrations.map((row) => [row.id, row]));

    for (const user of users) {
      const details = registrationById.get(user.id);

      if (!details) {
        // The report covers enabled users only and lags new accounts by a few
        // minutes. An enabled user missing from it is unverified, not proven
        // compliant, so it stays a finding — a lower one, because the cause is
        // usually timing rather than a missing method.
        ctx.fail({
          title: `Cannot verify MFA for ${user.userPrincipalName}`,
          description: `User ${user.displayName} is enabled in Entra ID but does not appear in the authentication methods registration report.`,
          resourceType: 'user',
          resourceId: user.userPrincipalName,
          severity: 'medium',
          remediation:
            'The report lags newly created accounts by a few minutes. Re-run the check later; if the user is still missing, confirm the account is active and licensed in Microsoft Entra ID.',
          evidence: {
            userId: user.id,
            displayName: user.displayName,
            userPrincipalName: user.userPrincipalName,
            checkedAt: new Date().toISOString(),
          },
        });
        continue;
      }

      if (details.isMfaRegistered) {
        ctx.pass({
          title: `MFA registered for ${user.userPrincipalName}`,
          description: `User ${user.displayName} has MFA registered with methods: ${details.methodsRegistered.join(', ') || 'unknown'}.`,
          resourceType: 'user',
          resourceId: user.userPrincipalName,
          evidence: {
            userId: user.id,
            displayName: user.displayName,
            userPrincipalName: user.userPrincipalName,
            isMfaRegistered: details.isMfaRegistered,
            isMfaCapable: details.isMfaCapable,
            methodsRegistered: details.methodsRegistered,
            preferredMethod:
              details.userPreferredMethodForSecondaryAuthentication ?? null,
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `No MFA registered for ${user.userPrincipalName}`,
          description: `User ${user.displayName} has not registered for MFA. DORA Art. 9 requires strong authentication for access to ICT systems.`,
          resourceType: 'user',
          resourceId: user.userPrincipalName,
          severity: 'high',
          remediation: `1. Go to Microsoft Entra ID > Users > ${user.displayName}\n2. Navigate to Authentication methods\n3. Require the user to register an MFA method (e.g., Microsoft Authenticator, FIDO2 key)\n4. Consider enabling Security Defaults or a Conditional Access policy to enforce MFA registration`,
          evidence: {
            userId: user.id,
            displayName: user.displayName,
            userPrincipalName: user.userPrincipalName,
            isMfaRegistered: details.isMfaRegistered,
            isMfaCapable: details.isMfaCapable,
            methodsRegistered: details.methodsRegistered,
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    ctx.log('Entra ID MFA registration check complete');
  },
};
