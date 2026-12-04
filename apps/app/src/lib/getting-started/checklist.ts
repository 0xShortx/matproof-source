/**
 * Getting-started checklist: 5 steps, each computed from real data.
 * Pure functions only (no DB), so they can be unit-tested.
 * The data loader is ./get-checklist-data.ts.
 *
 * The path needs no integration (plan-activation-2026-11-21.md, A1):
 * publish core policies, turn on the trust portal, answer a questionnaire.
 * Connecting the identity provider is optional and unlocks automatic checks.
 */

export const IDENTITY_PROVIDER_SLUGS = [
  'google-workspace',
  'microsoft-365',
  'entra-id',
  'okta',
  'jumpcloud',
] as const;

export const CORE_POLICY_TARGET = 3;

export type ChecklistStepId = 'policies' | 'trustPortal' | 'questionnaire' | 'identity' | 'invite';

export interface CheckRunLite {
  connectionId: string;
  checkId: string;
  checkName: string;
  status: string;
  failedCount: number;
  passedCount: number;
  createdAt: Date;
  taskId?: string | null;
}

export interface CheckSummary {
  passing: number;
  failing: number;
  fixed: number;
  firstFailing: { checkName: string; connectionId: string; taskId: string | null } | null;
}

/**
 * One state per (connection, check), from its latest `success`/`failed` run.
 * Mirrors `summarizeCheckRuns` in
 * apps/api/src/trigger/onboarding/onboarding-email-selection.ts.
 */
export function summarizeCheckRuns(runs: CheckRunLite[]): CheckSummary {
  const byKey = new Map<string, CheckRunLite[]>();
  for (const run of runs) {
    if (run.status !== 'success' && run.status !== 'failed') continue;
    const key = `${run.connectionId}:${run.checkId}`;
    const list = byKey.get(key) ?? [];
    list.push(run);
    byKey.set(key, list);
  }

  let passing = 0;
  let failing = 0;
  let fixed = 0;
  let firstFailing: CheckSummary['firstFailing'] = null;
  let firstFailingCount = Number.POSITIVE_INFINITY;

  for (const list of byKey.values()) {
    list.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const latest = list[list.length - 1]!;
    const latestFails = latest.failedCount > 0 || latest.status === 'failed';
    if (latestFails) {
      failing += 1;
      if (latest.failedCount < firstFailingCount) {
        firstFailingCount = latest.failedCount;
        firstFailing = {
          checkName: latest.checkName,
          connectionId: latest.connectionId,
          taskId: latest.taskId ?? null,
        };
      }
    } else {
      passing += 1;
      if (list.slice(0, -1).some((r) => r.failedCount > 0 || r.status === 'failed')) fixed += 1;
    }
  }

  return { passing, failing, fixed, firstFailing };
}

export interface ChecklistInput {
  organizationId: string;
  /** Onboarding answer: "google-workspace" | "microsoft-365" | "other" | null. */
  identityProvider: string | null;
  /** Provider slugs of ACTIVE integration connections. */
  activeConnectionSlugs: string[];
  checks: CheckSummary;
  publishedPolicyCount: number;
  /** Trust portal status is `published`. */
  trustPortalPublished: boolean;
  /**
   * Questionnaires of the org (uploaded or sample) with at least 1 answer.
   * A questionnaire that merely exists (the auto-created sample with 0
   * answers) does not complete the step.
   */
  answeredQuestionnaireCount: number;
  activeMemberCount: number;
  pendingInvitationCount: number;
}

export interface ChecklistStep {
  id: ChecklistStepId;
  done: boolean;
  href: string;
  /** Optional steps do not block the path to first value. */
  optional?: boolean;
  /** Extra values for the step's translated label. */
  values?: Record<string, string | number>;
}

export interface Checklist {
  steps: ChecklistStep[];
  completed: number;
  total: number;
  allDone: boolean;
  /** Short English summary for the AI assistant and support mails. */
  summary: string;
}

/** Name shown for the identity step, from the onboarding answer. */
export function identityProviderLabel(identityProvider: string | null): {
  name: string | null;
  search: string;
} {
  if (identityProvider === 'microsoft-365') return { name: 'Microsoft 365', search: 'Microsoft 365' };
  if (identityProvider === 'google-workspace') return { name: 'Google Workspace', search: 'Google Workspace' };
  if (identityProvider === 'other') return { name: null, search: '' };
  // No answer (older orgs): Google Workspace is the most common provider.
  return { name: 'Google Workspace', search: 'Google Workspace' };
}

function isIdentitySlug(slug: string): boolean {
  return (IDENTITY_PROVIDER_SLUGS as readonly string[]).includes(slug);
}

export function computeChecklist(input: ChecklistInput): Checklist {
  const base = `/${input.organizationId}`;
  const provider = identityProviderLabel(input.identityProvider);
  const identityConnected = input.activeConnectionSlugs.some(isIdentitySlug);
  const firstFailing = input.checks.firstFailing;

  const integrationsHref = (q: string) =>
    q ? `${base}/integrations?q=${encodeURIComponent(q)}` : `${base}/integrations`;

  const steps: ChecklistStep[] = [
    {
      id: 'policies',
      done: input.publishedPolicyCount >= CORE_POLICY_TARGET,
      href: `${base}/policies`,
      values: {
        published: Math.min(input.publishedPolicyCount, CORE_POLICY_TARGET),
        target: CORE_POLICY_TARGET,
      },
    },
    {
      id: 'trustPortal',
      done: input.trustPortalPublished,
      href: `${base}/trust?tab=portal-settings`,
    },
    {
      id: 'questionnaire',
      done: input.answeredQuestionnaireCount > 0,
      href: `${base}/questionnaire`,
    },
    {
      id: 'identity',
      done: identityConnected,
      href: integrationsHref(provider.search),
      optional: true,
      values: { provider: provider.name ?? '' },
    },
    {
      id: 'invite',
      done: input.activeMemberCount > 1 || input.pendingInvitationCount > 0,
      href: `${base}/people/all`,
    },
  ];

  const completed = steps.filter((s) => s.done).length;
  const summary = [
    `Getting-started checklist ${completed}/${steps.length}.`,
    `Identity provider chosen in onboarding: ${provider.name ?? 'other'}; connected: ${identityConnected ? 'yes' : 'no'}.`,
    `Active integrations: ${input.activeConnectionSlugs.length ? input.activeConnectionSlugs.join(', ') : 'none'}.`,
    `Integration checks: ${input.checks.passing} pass, ${input.checks.failing} fail, ${input.checks.fixed} fixed${firstFailing ? `; first failing check to fix: "${firstFailing.checkName}"` : ''}.`,
    `Published policies: ${input.publishedPolicyCount}.`,
    `Trust portal: ${input.trustPortalPublished ? 'published' : 'not published'}.`,
    `Questionnaires with answers: ${input.answeredQuestionnaireCount}.`,
    `Team: ${input.activeMemberCount} member(s), ${input.pendingInvitationCount} pending invitation(s).`,
  ].join(' ');

  // Optional steps (identity) never block "all done": the path needs no integration.
  const allDone = steps.filter((s) => !s.optional).every((s) => s.done);
  return { steps, completed, total: steps.length, allDone, summary };
}

/** The PostHog `checklist_3_of_5` milestone. */
export const CHECKLIST_MILESTONE = 3;

export function reachedMilestone(checklist: Checklist): boolean {
  return checklist.completed >= CHECKLIST_MILESTONE;
}
