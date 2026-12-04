import 'server-only';

import { db } from '@db/server';
import { cache } from 'react';
import { type Checklist, computeChecklist, summarizeCheckRuns } from './checklist';

/**
 * Loads the data for the getting-started checklist and computes it.
 * Used by the frameworks landing page, the AI chat route (as extra context)
 * and the "Ask a human" support mail.
 */
export const getChecklist = cache(async (organizationId: string): Promise<Checklist> => {
  const [
    org,
    connections,
    runs,
    publishedPolicyCount,
    trust,
    answeredQuestionnaireCount,
    activeMemberCount,
    pendingInvitationCount,
  ] = await Promise.all([
    db.organization.findUnique({
      where: { id: organizationId },
      select: { identityProvider: true },
    }),
    db.integrationConnection.findMany({
      where: { organizationId, status: 'active' },
      select: { provider: { select: { slug: true } } },
    }),
    db.integrationCheckRun.findMany({
      where: { connection: { organizationId }, status: { in: ['success', 'failed'] } },
      select: {
        connectionId: true,
        checkId: true,
        checkName: true,
        status: true,
        failedCount: true,
        passedCount: true,
        createdAt: true,
        taskId: true,
      },
      orderBy: { createdAt: 'desc' },
      // Daily runs pile up. The latest runs are enough to know the state.
      take: 1000,
    }),
    db.policy.count({
      where: { organizationId, status: 'published', isArchived: false, deletedAt: null },
    }),
    db.trust.findUnique({ where: { organizationId }, select: { status: true } }),
    // Done only when a questionnaire has answers, not when the sample exists.
    db.questionnaire.count({ where: { organizationId, answeredQuestions: { gt: 0 } } }),
    db.member.count({ where: { organizationId, deactivated: false } }),
    db.invitation.count({ where: { organizationId, status: 'pending' } }),
  ]);

  return computeChecklist({
    organizationId,
    identityProvider: org?.identityProvider ?? null,
    activeConnectionSlugs: connections.map((c) => c.provider.slug),
    checks: summarizeCheckRuns(runs),
    publishedPolicyCount,
    trustPortalPublished: trust?.status === 'published',
    answeredQuestionnaireCount,
    activeMemberCount,
    pendingInvitationCount,
  });
});
