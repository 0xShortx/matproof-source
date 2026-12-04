import 'server-only';

import { db } from '@db/server';
import {
  isOnboardingJobRunning,
  ONBOARDING_JOB_MAX_MS,
} from '@/trigger/tasks/onboarding/core-policies';

export { ONBOARDING_JOB_MAX_MS };

/**
 * Whether the current user can use "Publish core policies and continue" on
 * the questionnaire empty state. Mirrors the rules of publishAllPoliciesAction
 * (owners only, needs draft policies).
 *
 * The onboarding job tailors a few core policies first (core-policies.ts in
 * trigger/tasks/onboarding) and then sets Onboarding.policies. From that
 * moment the button unlocks as 'readyCore': it publishes ONLY the tailored
 * core policies (publishAllPoliciesAction applies the same rule on the
 * server). After the job completes, the gate is 'ready' and the button
 * publishes all drafts, as before.
 */
export type PublishGate = 'ready' | 'readyCore' | 'notOwner' | 'generating' | 'noDrafts';

/** Pure gate rules, unit tested in publish-gate.test.ts. */
export function computePublishGate(input: {
  isOwner: boolean;
  draftCount: number;
  triggerJobId: string | null | undefined;
  triggerJobCompleted: boolean;
  /** Onboarding.policies: the core policies are tailored. */
  corePoliciesReady: boolean;
  orgCreatedAt: Date | null | undefined;
  now?: number;
}): PublishGate {
  const jobRunning = isOnboardingJobRunning(input);

  if (jobRunning && !input.corePoliciesReady) return 'generating';
  if (!input.isOwner) return 'notOwner';
  if (input.draftCount === 0) return 'noDrafts';
  return jobRunning ? 'readyCore' : 'ready';
}

export async function getPublishGate(params: {
  organizationId: string;
  userId: string;
}): Promise<PublishGate> {
  const { organizationId, userId } = params;
  const [member, onboarding, org, draftCount] = await Promise.all([
    db.member.findFirst({
      where: { userId, organizationId, deactivated: false },
      select: { role: true },
    }),
    db.onboarding.findUnique({
      where: { organizationId },
      select: { triggerJobId: true, triggerJobCompleted: true, policies: true },
    }),
    db.organization.findUnique({ where: { id: organizationId }, select: { createdAt: true } }),
    db.policy.count({
      where: { organizationId, status: 'draft', isArchived: false, deletedAt: null },
    }),
  ]);

  return computePublishGate({
    isOwner: !!member?.role.includes('owner'),
    draftCount,
    triggerJobId: onboarding?.triggerJobId,
    triggerJobCompleted: !!onboarding?.triggerJobCompleted,
    corePoliciesReady: !!onboarding?.policies,
    orgCreatedAt: org?.createdAt,
  });
}
