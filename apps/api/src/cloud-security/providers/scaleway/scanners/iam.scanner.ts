/**
 * IAM & identity scanner.
 *
 * Checks:
 *   - iam_user_mfa                 All console users have 2FA enabled
 *   - iam_api_key_rotation         No API key older than 90 days
 *   - iam_inactive_keys            No API keys unused >90 days
 *   - iam_overprivileged_humans    Humans with OrganizationManager etc.
 *   - iam_orphan_service_accounts  Applications with no recent activity
 *   - iam_guest_policies_scoped    Guests with project-scoped permissions only
 */

import type { SecurityFinding } from '../../../cloud-security.service';
import { fail, pass, type ScanContext } from '../common';

// -----------------------------------------------------------------------------
// Scaleway IAM types (only the fields we consume)
// -----------------------------------------------------------------------------

interface IamUser {
  id: string;
  email?: string;
  username?: string;
  mfa?: boolean;
  type?: 'owner' | 'member' | 'guest';
  status?: 'activated' | 'locked' | 'pending_invitation';
  last_login_at?: string;
  created_at?: string;
  updated_at?: string;
}

interface IamApiKey {
  access_key: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  expires_at?: string | null;
  default_project_id?: string;
  editable?: boolean;
  application_id?: string | null;
  user_id?: string | null;
}

interface IamApplication {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  organization_id: string;
  editable?: boolean;
  deletable?: boolean;
  managed?: boolean;
  nb_api_keys?: number;
  tags?: string[];
}

interface IamPolicy {
  id: string;
  name: string;
  organization_id: string;
  created_at: string;
  editable?: boolean;
  user_id?: string | null;
  group_id?: string | null;
  application_id?: string | null;
  rules?: IamPolicyRule[];
}

interface IamPolicyRule {
  id?: string;
  permission_set_names?: string[];
  condition?: string;
  organization_id?: string | null;
  project_ids?: string[] | null;
  account_root_user_id?: string | null;
}

// -----------------------------------------------------------------------------
// Thresholds
// -----------------------------------------------------------------------------

const KEY_ROTATION_DAYS = 90;
const KEY_INACTIVE_DAYS = 90;

const ORG_WIDE_DANGEROUS_PERMS = [
  'OrganizationManager',
  'AllProductsFullAccess',
  'BillingManager',
];

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

const ageInDays = (iso: string | undefined | null): number | null => {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return null;
  return (Date.now() - ts) / (1000 * 60 * 60 * 24);
};

const displayNameForUser = (u: IamUser): string => u.email ?? u.username ?? u.id;

// -----------------------------------------------------------------------------
// Checks
// -----------------------------------------------------------------------------

async function checkUserMfa(ctx: ScanContext, users: IamUser[]): Promise<SecurityFinding[]> {
  return users
    .filter((u) => u.status !== 'pending_invitation')
    .map((u) => {
      if (u.mfa) {
        return pass({
          checkId: 'iam_user_mfa',
          title: `MFA enabled for ${displayNameForUser(u)}`,
          description: 'User has 2FA enabled on their Scaleway console account.',
          resourceType: 'iam_user',
          resourceId: u.id,
          evidence: { email: u.email, type: u.type, status: u.status },
        });
      }
      return fail({
        checkId: 'iam_user_mfa',
        title: `MFA disabled for ${displayNameForUser(u)}`,
        description: 'User can log in to the Scaleway console without a second factor.',
        severity: 'high',
        resourceType: 'iam_user',
        resourceId: u.id,
        remediation:
          'Ask the user to enable 2FA in Console → Profile → Security, or enforce MFA at org level (IAM → Policies).',
        evidence: { email: u.email, type: u.type },
      });
    });
}

async function checkApiKeyRotation(
  ctx: ScanContext,
  keys: IamApiKey[],
): Promise<SecurityFinding[]> {
  return keys.map((k) => {
    const age = ageInDays(k.created_at);
    if (age === null) {
      return fail({
        checkId: 'iam_api_key_rotation',
        title: `Cannot determine age of API key ${k.access_key}`,
        description: 'The API returned no created_at timestamp; unable to verify rotation.',
        severity: 'low',
        resourceType: 'iam_api_key',
        resourceId: k.access_key,
        remediation: 'Rotate the key manually and verify it appears with a created_at field.',
      });
    }
    if (age > KEY_ROTATION_DAYS) {
      return fail({
        checkId: 'iam_api_key_rotation',
        title: `API key older than ${KEY_ROTATION_DAYS} days`,
        description: `Key ${k.access_key} was created ${Math.floor(age)} days ago. Rotate to reduce blast radius if compromised.`,
        severity: 'medium',
        resourceType: 'iam_api_key',
        resourceId: k.access_key,
        remediation:
          'Generate a replacement key in IAM → API keys → Generate, update your workloads, then delete the old key.',
        evidence: { ageDays: Math.floor(age), createdAt: k.created_at },
      });
    }
    return pass({
      checkId: 'iam_api_key_rotation',
      title: `API key rotated within ${KEY_ROTATION_DAYS} days`,
      description: `Key ${k.access_key} is ${Math.floor(age)} days old.`,
      resourceType: 'iam_api_key',
      resourceId: k.access_key,
      evidence: { ageDays: Math.floor(age) },
    });
  });
}

async function checkInactiveKeys(
  ctx: ScanContext,
  keys: IamApiKey[],
): Promise<SecurityFinding[]> {
  // Scaleway's /iam/v1alpha1/api-keys doesn't expose last-used; fall back to updated_at
  // as a best-effort signal. Document this limitation in the evidence.
  return keys.map((k) => {
    const lastSignal = k.updated_at ?? k.created_at;
    const age = ageInDays(lastSignal);
    if (age === null) {
      return pass({
        checkId: 'iam_inactive_keys',
        title: `API key ${k.access_key} activity unknown`,
        description: 'No usage metadata available; cannot confirm inactivity.',
        resourceType: 'iam_api_key',
        resourceId: k.access_key,
        evidence: { reason: 'missing_updated_at' },
      });
    }
    if (age > KEY_INACTIVE_DAYS) {
      return fail({
        checkId: 'iam_inactive_keys',
        title: `API key likely inactive (>${KEY_INACTIVE_DAYS} days since last update)`,
        description: `Key ${k.access_key} has not been updated in ${Math.floor(age)} days. If unused, delete it.`,
        severity: 'medium',
        resourceType: 'iam_api_key',
        resourceId: k.access_key,
        remediation:
          'If this key is unused, delete it via IAM → API keys. Scaleway does not expose last-used timestamps; cross-check with your application logs.',
        evidence: {
          inactivityDays: Math.floor(age),
          signal: 'updated_at',
          limitation: 'Scaleway API does not expose last-used timestamps',
        },
      });
    }
    return pass({
      checkId: 'iam_inactive_keys',
      title: `API key active within ${KEY_INACTIVE_DAYS} days`,
      description: `Key ${k.access_key} updated ${Math.floor(age)} days ago.`,
      resourceType: 'iam_api_key',
      resourceId: k.access_key,
      evidence: { inactivityDays: Math.floor(age) },
    });
  });
}

async function checkOverprivilegedHumans(
  ctx: ScanContext,
  users: IamUser[],
  policies: IamPolicy[],
): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];
  const humanUserIds = new Set(users.map((u) => u.id));

  for (const policy of policies) {
    if (!policy.user_id || !humanUserIds.has(policy.user_id)) continue;
    const user = users.find((u) => u.id === policy.user_id);
    const label = user ? displayNameForUser(user) : policy.user_id;

    const dangerousSets = (policy.rules ?? [])
      .flatMap((r) => r.permission_set_names ?? [])
      .filter((p) => ORG_WIDE_DANGEROUS_PERMS.includes(p));

    const orgWide = (policy.rules ?? []).some(
      (r) => r.organization_id && (!r.project_ids || r.project_ids.length === 0),
    );

    if (dangerousSets.length > 0 && orgWide) {
      findings.push(
        fail({
          checkId: 'iam_overprivileged_humans',
          title: `Human user ${label} has org-wide admin permissions`,
          description: `Policy "${policy.name}" grants ${dangerousSets.join(', ')} at org scope to a human account.`,
          severity: 'high',
          resourceType: 'iam_policy',
          resourceId: policy.id,
          remediation:
            'Reserve org-wide admin permissions for machine-to-machine Applications. Demote this user to project-scoped roles.',
          evidence: { user: label, dangerousSets, policyName: policy.name },
        }),
      );
    } else {
      findings.push(
        pass({
          checkId: 'iam_overprivileged_humans',
          title: `Policy ${policy.name} scoped appropriately for ${label}`,
          description: 'No org-wide dangerous permission sets attached to this user policy.',
          resourceType: 'iam_policy',
          resourceId: policy.id,
          evidence: { user: label, policyName: policy.name },
        }),
      );
    }
  }

  return findings;
}

async function checkOrphanServiceAccounts(
  ctx: ScanContext,
  apps: IamApplication[],
): Promise<SecurityFinding[]> {
  return apps.map((app) => {
    const hasTags = (app.tags ?? []).length > 0;
    const hasKeys = (app.nb_api_keys ?? 0) > 0;
    const age = ageInDays(app.updated_at ?? app.created_at);

    // Orphan = no tags AND no keys AND stale
    const isOrphan = !hasTags && !hasKeys && age !== null && age > 30;
    if (isOrphan) {
      return fail({
        checkId: 'iam_orphan_service_accounts',
        title: `Application "${app.name}" looks orphaned`,
        description: `No tags, no API keys, untouched for ${Math.floor(age!)} days. If unused, delete it.`,
        severity: 'low',
        resourceType: 'iam_application',
        resourceId: app.id,
        remediation:
          'Tag applications with their owner (e.g., owner:team-name), or delete the application if no longer needed.',
        evidence: { tags: app.tags ?? [], nbApiKeys: app.nb_api_keys ?? 0, ageDays: Math.floor(age!) },
      });
    }
    return pass({
      checkId: 'iam_orphan_service_accounts',
      title: `Application "${app.name}" has ownership signals`,
      description: `Tags: ${hasTags ? 'yes' : 'no'}, API keys: ${app.nb_api_keys ?? 0}.`,
      resourceType: 'iam_application',
      resourceId: app.id,
      evidence: { tags: app.tags ?? [], nbApiKeys: app.nb_api_keys ?? 0 },
    });
  });
}

async function checkGuestPoliciesScoped(
  ctx: ScanContext,
  users: IamUser[],
  policies: IamPolicy[],
): Promise<SecurityFinding[]> {
  const guestIds = new Set(users.filter((u) => u.type === 'guest').map((u) => u.id));
  const findings: SecurityFinding[] = [];

  for (const policy of policies) {
    if (!policy.user_id || !guestIds.has(policy.user_id)) continue;
    const guest = users.find((u) => u.id === policy.user_id);
    const label = guest ? displayNameForUser(guest) : policy.user_id;

    const orgWide = (policy.rules ?? []).some(
      (r) => r.organization_id && (!r.project_ids || r.project_ids.length === 0),
    );

    if (orgWide) {
      findings.push(
        fail({
          checkId: 'iam_guest_policies_scoped',
          title: `Guest ${label} has org-wide policy`,
          description: `Policy "${policy.name}" is scoped to the whole organization. Guests should be project-scoped.`,
          severity: 'medium',
          resourceType: 'iam_policy',
          resourceId: policy.id,
          remediation:
            'Edit the policy to target specific project IDs instead of the whole organization.',
          evidence: { guest: label, policyName: policy.name },
        }),
      );
    } else {
      findings.push(
        pass({
          checkId: 'iam_guest_policies_scoped',
          title: `Guest ${label} policy is project-scoped`,
          description: 'Policy rules are restricted to specific projects.',
          resourceType: 'iam_policy',
          resourceId: policy.id,
          evidence: { guest: label, policyName: policy.name },
        }),
      );
    }
  }

  return findings;
}

// -----------------------------------------------------------------------------
// Entry point
// -----------------------------------------------------------------------------

export async function scanIam(ctx: ScanContext): Promise<SecurityFinding[]> {
  const findings: SecurityFinding[] = [];

  const users = await ctx.client.listAll<IamUser>(
    '/iam/v1alpha1/users',
    { organization_id: ctx.organizationId },
    'users',
  );
  const apiKeys = await ctx.client.listAll<IamApiKey>(
    '/iam/v1alpha1/api-keys',
    { organization_id: ctx.organizationId },
    'api_keys',
  );
  const applications = await ctx.client.listAll<IamApplication>(
    '/iam/v1alpha1/applications',
    { organization_id: ctx.organizationId },
    'applications',
  );
  const policies = await ctx.client.listAll<IamPolicy>(
    '/iam/v1alpha1/policies',
    { organization_id: ctx.organizationId },
    'policies',
  );

  findings.push(...(await checkUserMfa(ctx, users)));
  findings.push(...(await checkApiKeyRotation(ctx, apiKeys)));
  findings.push(...(await checkInactiveKeys(ctx, apiKeys)));
  findings.push(...(await checkOverprivilegedHumans(ctx, users, policies)));
  findings.push(...(await checkOrphanServiceAccounts(ctx, applications)));
  findings.push(...(await checkGuestPoliciesScoped(ctx, users, policies)));

  return findings;
}
