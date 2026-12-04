/**
 * Okta MFA Enforcement Check
 *
 * Verifies that all active users have at least one MFA factor enrolled.
 * DORA Article 9 requires strong authentication for ICT systems.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';

interface OktaUser {
  id: string;
  status: string;
  profile: {
    firstName: string;
    lastName: string;
    email: string;
    login: string;
  };
  created: string;
  lastLogin: string | null;
  lastUpdated: string;
}

interface OktaFactor {
  id: string;
  factorType: string;
  provider: string;
  status: 'ACTIVE' | 'PENDING_ACTIVATION' | 'ENROLLED' | 'DISABLED' | 'NOT_SETUP';
  vendorName?: string;
}

export const mfaEnforcementCheck: IntegrationCheck = {
  id: 'mfa_enforcement',
  name: 'MFA Enforcement',
  description:
    'Verify that all active Okta users have at least one MFA factor enrolled (DORA Art. 9)',
  taskMapping: TASK_TEMPLATES.twoFactorAuth,
  defaultSeverity: 'high',

  run: async (ctx) => {
    const oktaDomain = ctx.credentials.oktaDomain;

    if (!oktaDomain) {
      ctx.fail({
        title: 'Okta domain not configured',
        description: 'The Okta domain URL is not configured for this integration.',
        resourceType: 'integration',
        resourceId: 'okta',
        severity: 'high',
        remediation:
          'Open the integration settings and provide your Okta domain URL (e.g. https://your-org.okta.com).',
      });
      return;
    }

    ctx.log('Starting Okta MFA enforcement check');

    // Fetch active users
    let users: OktaUser[];
    try {
      users = await ctx.fetch<OktaUser[]>(`${oktaDomain}/api/v1/users?limit=200`);
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch Okta users',
        description: `Could not retrieve users from Okta: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'okta',
        severity: 'high',
        remediation:
          'Verify the Okta API token has the okta.users.read scope and the domain URL is correct.',
        evidence: { error: errorMsg },
      });
      return;
    }

    // Filter to active users only
    const activeUsers = users.filter((u) => u.status === 'ACTIVE');
    ctx.log(`Found ${users.length} total users, ${activeUsers.length} active`);

    if (activeUsers.length === 0) {
      ctx.pass({
        title: 'No active users found',
        description: 'No active users were found in Okta to check MFA enrollment.',
        resourceType: 'organization',
        resourceId: 'okta',
        evidence: { totalUsers: users.length, activeUsers: 0 },
      });
      return;
    }

    // Check MFA factors for each active user
    for (const user of activeUsers) {
      let factors: OktaFactor[];
      try {
        factors = await ctx.fetch<OktaFactor[]>(
          `${oktaDomain}/api/v1/users/${user.id}/factors`,
        );
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        ctx.warn(`Could not fetch MFA factors for user ${user.profile.email}: ${errorMsg}`);
        ctx.fail({
          title: `Cannot verify MFA for ${user.profile.email}`,
          description: `Could not retrieve MFA factors for user ${user.profile.firstName} ${user.profile.lastName}.`,
          resourceType: 'user',
          resourceId: user.profile.email,
          severity: 'medium',
          remediation:
            'Verify the API token has permission to read user factors, then re-run the check.',
          evidence: { userId: user.id, error: errorMsg },
        });
        continue;
      }

      const activeFactors = factors.filter(
        (f) => f.status === 'ACTIVE' || f.status === 'ENROLLED',
      );

      if (activeFactors.length > 0) {
        ctx.pass({
          title: `MFA enrolled for ${user.profile.email}`,
          description: `User ${user.profile.firstName} ${user.profile.lastName} has ${activeFactors.length} MFA factor(s) enrolled.`,
          resourceType: 'user',
          resourceId: user.profile.email,
          evidence: {
            userId: user.id,
            email: user.profile.email,
            name: `${user.profile.firstName} ${user.profile.lastName}`,
            factorCount: activeFactors.length,
            factors: activeFactors.map((f) => ({
              type: f.factorType,
              provider: f.provider,
              status: f.status,
            })),
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `No MFA enrolled for ${user.profile.email}`,
          description: `User ${user.profile.firstName} ${user.profile.lastName} has no active MFA factors. DORA Art. 9 requires strong authentication.`,
          resourceType: 'user',
          resourceId: user.profile.email,
          severity: 'high',
          remediation: `1. Go to Okta Admin Console > Directory > People\n2. Select user "${user.profile.email}"\n3. Navigate to the "Multifactor" tab\n4. Enroll the user in at least one MFA factor (e.g., Okta Verify, FIDO2)`,
          evidence: {
            userId: user.id,
            email: user.profile.email,
            name: `${user.profile.firstName} ${user.profile.lastName}`,
            allFactors: factors.map((f) => ({
              type: f.factorType,
              provider: f.provider,
              status: f.status,
            })),
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    ctx.log('Okta MFA enforcement check complete');
  },
};
