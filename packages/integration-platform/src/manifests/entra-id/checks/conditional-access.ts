/**
 * Entra ID Conditional Access Check
 *
 * Verifies that at least one conditional access policy exists
 * and is enabled with MFA requirements. Conditional access policies
 * are critical for enforcing role-based access controls per DORA.
 */

import { TASK_TEMPLATES } from '../../../task-mappings';
import type { IntegrationCheck } from '../../../types';
import { fetchAllGraphPages } from '../graph';
import type { EntraIdConditionalAccessPolicy } from '../types';

export const conditionalAccessCheck: IntegrationCheck = {
  id: 'conditional_access',
  name: 'Conditional Access Policies',
  description:
    'Verify that conditional access policies exist and enforce MFA for user access control',
  taskMapping: TASK_TEMPLATES.rolebasedAccessControls,
  defaultSeverity: 'high',

  run: async (ctx) => {
    ctx.log('Starting Entra ID conditional access check');

    // Fetch conditional access policies
    let policies: EntraIdConditionalAccessPolicy[];
    try {
      const page = await fetchAllGraphPages<EntraIdConditionalAccessPolicy>(
        ctx,
        '/identity/conditionalAccess/policies',
      );
      policies = page.items;
      if (page.truncated) {
        ctx.warn(
          'Entra ID returned more conditional access policies than this check reads in one run',
        );
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      ctx.fail({
        title: 'Failed to fetch conditional access policies',
        description: `Could not retrieve conditional access policies from Microsoft Graph: ${errorMsg}`,
        resourceType: 'integration',
        resourceId: 'entra-id',
        severity: 'high',
        remediation:
          'Verify the app registration has the Policy.Read.All Microsoft Graph permission and that an administrator has granted consent for the tenant. Reconnect the integration afterwards, because consent does not apply to a token that was already issued.',
        evidence: { error: errorMsg },
      });
      return;
    }

    ctx.log(`Found ${policies.length} conditional access policies`);

    if (policies.length === 0) {
      ctx.fail({
        title: 'No conditional access policies configured',
        description:
          'No conditional access policies exist in Entra ID. DORA requires access controls to be enforced for ICT systems.',
        resourceType: 'organization',
        resourceId: 'entra-id',
        severity: 'high',
        remediation:
          '1. Go to Microsoft Entra ID > Security > Conditional Access\n2. Create a new policy\n3. Target "All users" (or appropriate groups)\n4. Target "All cloud apps" (or critical applications)\n5. Under Grant, select "Require multi-factor authentication"\n6. Enable the policy',
      });
      return;
    }

    // Check for enabled policies that require MFA
    const enabledPolicies = policies.filter((p) => p.state === 'enabled');
    const mfaPolicies = enabledPolicies.filter(
      (p) =>
        p.grantControls?.builtInControls?.includes('mfa') ||
        p.grantControls?.builtInControls?.includes('passwordChange'),
    );

    ctx.log(
      `${enabledPolicies.length} enabled policies, ${mfaPolicies.length} enforce MFA`,
    );

    // Emit results per policy for audit trail
    for (const policy of policies) {
      const isEnabled = policy.state === 'enabled';
      const requiresMfa = policy.grantControls?.builtInControls?.includes('mfa') ?? false;

      if (isEnabled && requiresMfa) {
        ctx.pass({
          title: `Conditional access policy active: ${policy.displayName}`,
          description: `Policy "${policy.displayName}" is enabled and requires MFA.`,
          resourceType: 'policy',
          resourceId: policy.id,
          evidence: {
            policyId: policy.id,
            displayName: policy.displayName,
            state: policy.state,
            grantControls: policy.grantControls,
            conditions: {
              users: policy.conditions.users,
              applications: policy.conditions.applications,
            },
            createdDateTime: policy.createdDateTime,
            modifiedDateTime: policy.modifiedDateTime,
            checkedAt: new Date().toISOString(),
          },
        });
      } else if (isEnabled) {
        ctx.pass({
          title: `Conditional access policy active: ${policy.displayName}`,
          description: `Policy "${policy.displayName}" is enabled but does not require MFA. Consider adding MFA as a grant control.`,
          resourceType: 'policy',
          resourceId: policy.id,
          evidence: {
            policyId: policy.id,
            displayName: policy.displayName,
            state: policy.state,
            grantControls: policy.grantControls,
            checkedAt: new Date().toISOString(),
          },
        });
      } else {
        ctx.fail({
          title: `Conditional access policy disabled: ${policy.displayName}`,
          description: `Policy "${policy.displayName}" exists but is not enabled (state: ${policy.state}).`,
          resourceType: 'policy',
          resourceId: policy.id,
          severity: 'medium',
          remediation: `1. Go to Microsoft Entra ID > Security > Conditional Access\n2. Open policy "${policy.displayName}"\n3. Set the policy state to "On"\n4. Review the conditions and grant controls before enabling`,
          evidence: {
            policyId: policy.id,
            displayName: policy.displayName,
            state: policy.state,
            grantControls: policy.grantControls,
            checkedAt: new Date().toISOString(),
          },
        });
      }
    }

    // Overall summary
    if (mfaPolicies.length > 0) {
      ctx.pass({
        title: 'MFA enforced via conditional access',
        description: `${mfaPolicies.length} conditional access policy(ies) actively enforce MFA.`,
        resourceType: 'organization',
        resourceId: 'entra-id',
        evidence: {
          totalPolicies: policies.length,
          enabledPolicies: enabledPolicies.length,
          mfaPolicies: mfaPolicies.length,
          mfaPolicyNames: mfaPolicies.map((p) => p.displayName),
          checkedAt: new Date().toISOString(),
        },
      });
    } else {
      ctx.fail({
        title: 'No conditional access policies enforce MFA',
        description: `${enabledPolicies.length} policy(ies) are enabled but none require MFA. DORA mandates strong authentication controls.`,
        resourceType: 'organization',
        resourceId: 'entra-id',
        severity: 'high',
        remediation:
          '1. Go to Microsoft Entra ID > Security > Conditional Access\n2. Edit an existing policy or create a new one\n3. Under Grant, select "Require multi-factor authentication"\n4. Enable the policy',
        evidence: {
          totalPolicies: policies.length,
          enabledPolicies: enabledPolicies.length,
          enabledPolicyNames: enabledPolicies.map((p) => p.displayName),
          checkedAt: new Date().toISOString(),
        },
      });
    }

    ctx.log('Entra ID conditional access check complete');
  },
};
