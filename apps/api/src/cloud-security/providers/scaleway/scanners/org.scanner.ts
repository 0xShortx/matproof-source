/**
 * Org-level hardening scanner.
 *
 * Checks:
 *   - org_billing_alerts      Billing alert configured
 *   - org_mfa_enforced        Org-level MFA-required policy active
 *   - org_sso_configured      SSO/SAML configured if org has > 10 users
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

interface IamUserLite {
  id: string;
  email?: string;
  type?: string;
  status?: string;
}

interface IamPolicyLite {
  id: string;
  name: string;
  rules?: Array<{
    organization_id?: string | null;
    project_ids?: string[] | null;
    permission_set_names?: string[];
    condition?: string;
  }>;
}

const SSO_USER_THRESHOLD = 10;

export async function scanOrg(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  // --------- Billing alerts ---------
  // Scaleway does not expose a public API for billing alerts / budgets today —
  // they're only configurable via the Console. Emit a manual-verification finding
  // so the control appears on the dashboard and auditors can attach evidence.
  findings.push(
    fail({
      checkId: 'org_billing_alerts',
      title: 'Billing alerts require manual verification',
      description:
        'Scaleway does not expose billing alerts through its public API. Matproof cannot automatically confirm that budget thresholds are configured.',
      severity: 'low',
      resourceType: 'organization',
      resourceId: ctx.organizationId,
      remediation:
        'Confirm that at least one billing alert / budget is configured in Console → Billing → Budgets. Upload a screenshot to the evidence store for this control.',
      evidence: { reason: 'api_not_available' },
    }),
  );

  // --------- Org-level MFA enforcement ---------
  // Scaleway doesn't have a first-class "enforce MFA" toggle; compliance is signalled by
  // a policy named something like "Enforce MFA" that targets all users with a condition
  // requiring mfa_present == true. Best-effort: look for a policy with that structure.
  try {
    const policies = await ctx.client.listAll<IamPolicyLite>(
      '/iam/v1alpha1/policies',
      { organization_id: ctx.organizationId },
      'policies',
    );
    const mfaEnforcing = policies.find((p) =>
      (p.rules ?? []).some(
        (r) =>
          r.condition?.toLowerCase().includes('mfa_present') ||
          r.condition?.toLowerCase().includes('mfa_enabled'),
      ),
    );
    if (mfaEnforcing) {
      findings.push(
        pass({
          checkId: 'org_mfa_enforced',
          title: 'Org has an MFA-enforcing IAM policy',
          description: `Policy "${mfaEnforcing.name}" references an MFA condition.`,
          resourceType: 'organization',
          resourceId: ctx.organizationId,
        }),
      );
    } else {
      findings.push(
        fail({
          checkId: 'org_mfa_enforced',
          title: 'No org-level MFA enforcement policy',
          description:
            'No IAM policy references mfa_present/mfa_enabled as a condition. MFA is currently opt-in per user.',
          severity: 'high',
          resourceType: 'organization',
          resourceId: ctx.organizationId,
          remediation:
            'Create an IAM policy with a condition like `mfa_present == true` applied to all authenticated users.',
        }),
      );
    }
  } catch (err) {
    ctx.logger.warn(
      `MFA policy check failed: ${err instanceof Error ? err.message : String(err)}`,
    );
  }

  // --------- SSO for large orgs ---------
  let userCount = 0;
  try {
    const users = await ctx.client.listAll<IamUserLite>(
      '/iam/v1alpha1/users',
      { organization_id: ctx.organizationId },
      'users',
    );
    userCount = users.length;
  } catch {
    // Already surfaced by iam scanner
  }

  if (userCount > SSO_USER_THRESHOLD) {
    // Scaleway's SSO configuration isn't exposed through a public API.
    // Emit a manual-verification finding so the control still appears on the dashboard.
    findings.push(
      fail({
        checkId: 'org_sso_configured',
        title: `Org has ${userCount} users — SSO status requires manual verification`,
        description:
          'Scaleway does not expose SSO configuration through its public API. Matproof cannot automatically confirm SAML/OIDC is enabled.',
        severity: 'medium',
        resourceType: 'organization',
        resourceId: ctx.organizationId,
        remediation:
          'Configure and attest SSO in Console → IAM → SSO → Connect identity provider. Upload evidence for this control.',
        evidence: { userCount, reason: 'api_not_available' },
      }),
    );
  }

  return findings;
}
