/**
 * Microsoft 365 identity checks from Microsoft Secure Score.
 *
 * Reads Microsoft's own assessment of four identity controls through
 * GET /security/secureScores and GET /security/secureScoreControlProfiles.
 * Both need only SecurityEvents.Read.All, which the Microsoft 365 manifest
 * already requests, so no new admin consent is needed.
 *
 * A control counts as passing when Secure Score awards it the full points.
 * If the tenant's score does not list the control, or the score cannot be
 * read, the check records nothing: the run is held as inconclusive (our side)
 * instead of telling the customer they failed.
 *
 * Direct checks (per-user MFA registration, the authorization policy for
 * guests, conditional access) need AuditLog.Read.All, User.Read.All and
 * Policy.Read.All. Those scopes are on the Entra ID manifest, not this one.
 */

import { TASK_TEMPLATES, type TaskTemplateId } from '../../../task-mappings';
import type { CheckContext, IntegrationCheck } from '../../../types';

interface ControlScore {
  controlName: string;
  controlCategory?: string;
  description?: string;
  score?: number;
  scoreInPercentage?: number;
  implementationStatus?: string;
}

interface SecureScoresResponse {
  value: Array<{
    id: string;
    createdDateTime?: string;
    controlScores?: ControlScore[];
  }>;
}

interface ControlProfile {
  id: string;
  title?: string;
  maxScore?: number;
  deprecated?: boolean;
  remediation?: string;
  actionUrl?: string;
}

interface ControlProfilesResponse {
  value: ControlProfile[];
  '@odata.nextLink'?: string;
}

interface SecureScoreSnapshot {
  scoredAt: string | null;
  scores: Map<string, ControlScore>;
  profiles: ControlProfile[];
}

async function readSecureScore(ctx: CheckContext): Promise<SecureScoreSnapshot | null> {
  try {
    const scores = await ctx.fetch<SecureScoresResponse>('/security/secureScores?$top=1');
    const latest = scores.value?.[0];
    if (!latest) {
      ctx.warn('Microsoft Secure Score returned no score for this tenant yet');
      return null;
    }
    const profiles = await ctx.fetch<ControlProfilesResponse>(
      '/security/secureScoreControlProfiles?$top=500',
    );
    return {
      scoredAt: latest.createdDateTime ?? null,
      scores: new Map((latest.controlScores ?? []).map((c) => [c.controlName, c])),
      profiles: (profiles.value ?? []).filter((p) => !p.deprecated),
    };
  } catch (error) {
    // Usually a missing Entra role (Security Reader / Global Reader) for the
    // connecting account. Not a compliance finding: hold the run.
    ctx.warn('Could not read Microsoft Secure Score', {
      error: error instanceof Error ? error.message : String(error),
    });
    return null;
  }
}

function isFullScore(score: ControlScore, profile: ControlProfile | undefined): boolean {
  if (typeof score.scoreInPercentage === 'number') return score.scoreInPercentage >= 100;
  if (profile?.maxScore && typeof score.score === 'number') return score.score >= profile.maxScore;
  return false;
}

interface SecureScoreCheckSpec {
  id: string;
  name: string;
  description: string;
  taskMapping: TaskTemplateId;
  /** Secure Score control profile ids this check evaluates. */
  controlIds: string[];
  /** Also evaluate every control profile whose title matches. */
  titlePattern?: RegExp;
  passTitle: string;
  failTitle: string;
  fallbackRemediation: string;
}

export function createSecureScoreCheck(spec: SecureScoreCheckSpec): IntegrationCheck {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    taskMapping: spec.taskMapping,
    defaultSeverity: 'high',

    run: async (ctx) => {
      const snapshot = await readSecureScore(ctx);
      if (!snapshot) return;

      const profileIds = new Set(spec.controlIds);
      if (spec.titlePattern) {
        for (const profile of snapshot.profiles) {
          if (profile.title && spec.titlePattern.test(profile.title)) profileIds.add(profile.id);
        }
      }

      let evaluated = 0;
      for (const controlId of profileIds) {
        const score = snapshot.scores.get(controlId);
        if (!score) continue;
        evaluated++;
        const profile = snapshot.profiles.find((p) => p.id === controlId);
        const evidence = {
          source: 'Microsoft Secure Score',
          control: controlId,
          controlTitle: profile?.title ?? null,
          score: score.score ?? null,
          maxScore: profile?.maxScore ?? null,
          scoreInPercentage: score.scoreInPercentage ?? null,
          implementationStatus: score.implementationStatus ?? null,
          scoredAt: snapshot.scoredAt,
          checkedAt: new Date().toISOString(),
        };

        if (isFullScore(score, profile)) {
          ctx.pass({
            title: spec.passTitle,
            description: `Microsoft Secure Score awards full points for "${profile?.title ?? controlId}".`,
            resourceType: 'tenant-control',
            resourceId: controlId,
            evidence,
          });
        } else {
          ctx.fail({
            title: spec.failTitle,
            description: `Microsoft Secure Score does not award full points for "${profile?.title ?? controlId}". ${score.implementationStatus ?? ''}`.trim(),
            resourceType: 'tenant-control',
            resourceId: controlId,
            severity: 'high',
            remediation: [profile?.remediation, profile?.actionUrl]
              .filter((part): part is string => !!part && part.trim().length > 0)
              .join('\n\n')
              .replace(/<[^>]+>/g, '') || spec.fallbackRemediation,
            evidence,
          });
        }
      }

      if (evaluated === 0) {
        ctx.warn(`Secure Score lists none of the controls for "${spec.name}" in this tenant`);
      }
    },
  };
}

export const mfaAllUsersCheck = createSecureScoreCheck({
  id: 'mfa_all_users',
  name: 'MFA for All Users',
  description: 'Verify that all users can complete multifactor authentication (Microsoft Secure Score)',
  taskMapping: TASK_TEMPLATES.twoFactorAuth,
  controlIds: ['MFARegistrationV2'],
  passTitle: 'All users can complete MFA',
  failTitle: 'Not all users can complete MFA',
  fallbackRemediation:
    'In Microsoft Entra admin center, require MFA registration for all users (Security defaults or a Conditional Access policy).',
});

export const adminMfaCheck = createSecureScoreCheck({
  id: 'admin_mfa',
  name: 'MFA for Administrators',
  description: 'Verify that MFA is required for users in administrative roles (Microsoft Secure Score)',
  taskMapping: TASK_TEMPLATES.twoFactorAuth,
  controlIds: ['AdminMFAV2'],
  passTitle: 'MFA is required for administrators',
  failTitle: 'MFA is not required for all administrators',
  fallbackRemediation:
    'Create a Conditional Access policy that requires MFA for all directory roles, or turn on Security defaults.',
});

export const legacyAuthBlockedCheck = createSecureScoreCheck({
  id: 'legacy_auth_blocked',
  name: 'Legacy Authentication Blocked',
  description: 'Verify that legacy authentication protocols are blocked (Microsoft Secure Score)',
  taskMapping: TASK_TEMPLATES.twoFactorAuth,
  controlIds: ['BlockLegacyAuthentication'],
  passTitle: 'Legacy authentication is blocked',
  failTitle: 'Legacy authentication is not blocked',
  fallbackRemediation:
    'Create a Conditional Access policy that blocks the "Exchange ActiveSync clients" and "Other clients" client apps for all users.',
});

export const guestAccessCheck = createSecureScoreCheck({
  id: 'guest_access',
  name: 'Guest Access Restricted',
  description: 'Verify that guest user access is restricted (Microsoft Secure Score)',
  taskMapping: TASK_TEMPLATES.employeeAccess,
  controlIds: [],
  titlePattern: /guest/i,
  passTitle: 'Guest access is restricted',
  failTitle: 'Guest access is not fully restricted',
  fallbackRemediation:
    'In Microsoft Entra admin center > External Identities > External collaboration settings, restrict guest user access and who can invite guests.',
});
