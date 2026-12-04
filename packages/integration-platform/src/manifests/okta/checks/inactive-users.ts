/**
 * Okta Inactive Users Check
 *
 * Identifies suspended or deprovisioned user accounts that still exist in Okta.
 * Stale accounts represent a security risk and should be reviewed regularly.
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
  statusChanged: string | null;
}

export const inactiveUsersCheck: IntegrationCheck = {
  id: 'inactive_users',
  name: 'Inactive User Accounts',
  description:
    'Identify suspended or deprovisioned user accounts that may represent stale access risks',
  taskMapping: TASK_TEMPLATES.accessReviewLog,
  defaultSeverity: 'medium',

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

    ctx.log('Starting Okta inactive users check');

    // Fetch suspended and deprovisioned users
    let inactiveUsers: OktaUser[];
    try {
      inactiveUsers = await ctx.fetch<OktaUser[]>(
        `${oktaDomain}/api/v1/users?filter=status eq "SUSPENDED" or status eq "DEPROVISIONED"&limit=200`,
      );
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch inactive Okta users',
        description: `Could not retrieve inactive users from Okta: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'okta',
        severity: 'high',
        remediation:
          'Verify the Okta API token has the okta.users.read scope and the domain URL is correct.',
        evidence: { error: errorMsg },
      });
      return;
    }

    ctx.log(`Found ${inactiveUsers.length} inactive users`);

    if (inactiveUsers.length === 0) {
      ctx.pass({
        title: 'No stale user accounts found',
        description:
          'No suspended or deprovisioned user accounts were found in Okta. User lifecycle management appears healthy.',
        resourceType: 'organization',
        resourceId: 'okta',
        evidence: {
          inactiveUserCount: 0,
          checkedAt: new Date().toISOString(),
        },
      });
      return;
    }

    // Group by status for reporting
    const suspendedUsers = inactiveUsers.filter((u) => u.status === 'SUSPENDED');
    const deprovisionedUsers = inactiveUsers.filter((u) => u.status === 'DEPROVISIONED');

    // Emit a finding for each inactive user
    for (const user of inactiveUsers) {
      ctx.fail({
        title: `Stale ${user.status.toLowerCase()} account: ${user.profile.email}`,
        description: `User ${user.profile.firstName} ${user.profile.lastName} has status "${user.status}" and should be reviewed. Stale accounts increase the attack surface per DORA ICT risk management requirements.`,
        resourceType: 'user',
        resourceId: user.profile.email,
        severity: 'medium',
        remediation:
          user.status === 'SUSPENDED'
            ? `1. Go to Okta Admin Console > Directory > People\n2. Find user "${user.profile.email}"\n3. Either reactivate if still needed, or deactivate and delete the account\n4. Document the decision in your access review log`
            : `1. Go to Okta Admin Console > Directory > People\n2. Find user "${user.profile.email}"\n3. Delete the deprovisioned account to clean up directory\n4. Document the removal in your access review log`,
        evidence: {
          userId: user.id,
          email: user.profile.email,
          name: `${user.profile.firstName} ${user.profile.lastName}`,
          status: user.status,
          created: user.created,
          lastLogin: user.lastLogin,
          lastUpdated: user.lastUpdated,
          statusChanged: user.statusChanged,
          checkedAt: new Date().toISOString(),
        },
      });
    }

    // Also emit a summary pass for the overall check execution
    ctx.pass({
      title: 'Inactive user review completed',
      description: `Found ${inactiveUsers.length} inactive accounts (${suspendedUsers.length} suspended, ${deprovisionedUsers.length} deprovisioned) that require review.`,
      resourceType: 'organization',
      resourceId: 'okta',
      evidence: {
        totalInactive: inactiveUsers.length,
        suspended: suspendedUsers.length,
        deprovisioned: deprovisionedUsers.length,
        accounts: inactiveUsers.map((u) => ({
          email: u.profile.email,
          status: u.status,
          lastLogin: u.lastLogin,
          statusChanged: u.statusChanged,
        })),
        checkedAt: new Date().toISOString(),
      },
    });

    ctx.log('Okta inactive users check complete');
  },
};
