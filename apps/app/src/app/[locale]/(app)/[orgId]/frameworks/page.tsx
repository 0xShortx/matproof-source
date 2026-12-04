import { PlanLimitBanner } from '@/components/plan-limit-banner';
import { Nis2ClassificationCard } from '@/components/ai-suggestions/Nis2ClassificationCard';
import { DpiaCard } from '@/components/ai-suggestions/DpiaCard';
import { auth } from '@/utils/auth';
import { FindingStatus } from '@db';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { PLAN_LIMITS } from '@/lib/pricing';
import { getChecklist } from '@/lib/getting-started/get-checklist-data';
import { trackChecklistMilestone } from '@/lib/getting-started/track-milestone';
import { GettingStartedChecklist } from './components/GettingStartedChecklist';
import { Overview } from './components/Overview';
import { getAllFrameworkInstancesWithControls } from './data/getAllFrameworkInstancesWithControls';
import { getFrameworkWithComplianceScores } from './data/getFrameworkWithComplianceScores';
import { getPeopleScore } from './lib/getPeople';
import { getPublishedPoliciesScore } from './lib/getPolicies';
import { getDoneTasks } from './lib/getTasks';

// Helper to get session with dev mode support
async function getSessionWithDevMode() {
  // DEV MODE: Create mock session for local testing
  if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
    const devUser = await db.user.findFirst({
      where: { email: 'dev@local.test' },
    });
    if (devUser) {
      const devMember = await db.member.findFirst({
        where: { userId: devUser.id },
        include: { organization: true },
      });
      if (devMember) {
        return {
          user: {
            id: devUser.id,
            name: devUser.name || 'Dev User',
            email: devUser.email,
            emailVerified: devUser.emailVerified || false,
            image: devUser.image,
            createdAt: devUser.createdAt,
            updatedAt: devUser.updatedAt,
          },
          session: {
            id: 'dev-session',
            userId: devUser.id,
            token: 'dev-token',
            expiresAt: new Date(Date.now() + 86400000),
            createdAt: new Date(),
            updatedAt: new Date(),
            ipAddress: '127.0.0.1',
            userAgent: 'Dev Mode',
            activeOrganizationId: devMember.organizationId,
          },
        } as any;
      }
    }
  }

  // Normal auth check
  return await auth.api.getSession({
    headers: await headers(),
  });
}

export async function generateMetadata() {
  return {
    title: 'Overview',
  };
}

export default async function DashboardPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId: organizationId } = await params;

  const session = await getSessionWithDevMode();

  if (!session) {
    redirect('/login');
  }

  const org = await db.organization.findUnique({
    where: { id: organizationId },
    select: { onboardingCompleted: true },
  });

  if (org && org.onboardingCompleted === false) {
    redirect(`/onboarding/${organizationId}`);
  }

  // These eight reads are independent of each other, so they go out in one
  // batch. Awaiting them in sequence cost eight serial round-trips per render
  // and tripped Sentry's N+1 detector on this route.
  const [onboarding, member, tasks, frameworksWithControls, allFrameworks, scores, findings, orgData, checklist] =
    await Promise.all([
      // Onboarding status, to check if it's still running
      db.onboarding.findUnique({
        where: { organizationId },
        select: { triggerJobId: true },
      }),
      db.member.findFirst({
        where: {
          userId: session.user.id,
          organizationId,
          deactivated: false,
        },
      }),
      getControlTasks(organizationId),
      getAllFrameworkInstancesWithControls({ organizationId }),
      // Platform frameworks (organizationId IS NULL, visible=true) shown to
      // every org, plus this org's custom frameworks (regardless of
      // visibility — the org owns them).
      db.frameworkEditorFramework.findMany({
        where: {
          OR: [
            { visible: true, organizationId: null },
            { organizationId },
          ],
        },
      }),
      getScores(organizationId),
      getOrganizationFindings(organizationId),
      // Plan limits and AI suggestions
      db.organization.findUnique({
        where: { id: organizationId },
        select: { plan: true, nis2Suggestion: true, dpiaSuggestion: true },
      }),
      // Getting-started checklist (5 steps from real data)
      getChecklist(organizationId),
    ]);

  // Funnel event `checklist_3_of_5`, once per org. Fire and forget.
  void trackChecklistMilestone({ organizationId, userId: session.user.id, checklist });

  // Depends on the two above, so it stays sequential.
  const frameworksWithCompliance = await getFrameworkWithComplianceScores({
    frameworksWithControls,
    tasks,
  });
  const plan = (orgData?.plan ?? 'free') as keyof typeof PLAN_LIMITS;
  const limits = PLAN_LIMITS[plan];
  const frameworkCount = frameworksWithControls.length;

  return (
    <div className="space-y-4">
      <GettingStartedChecklist organizationId={organizationId} checklist={checklist} />
      <PlanLimitBanner
        current={frameworkCount}
        max={limits.maxFrameworks}
        resource="framework"
        orgId={organizationId}
      />
      <Overview
        frameworksWithControls={frameworksWithControls}
        frameworksWithCompliance={frameworksWithCompliance}
        allFrameworks={allFrameworks}
        organizationId={organizationId}
        publishedPoliciesScore={scores.publishedPoliciesScore}
        doneTasksScore={scores.doneTasksScore}
        peopleScore={scores.peopleScore}
        currentMember={member}
        onboardingTriggerJobId={onboarding?.triggerJobId ?? null}
        findings={findings}
      />
      {(orgData?.nis2Suggestion || orgData?.dpiaSuggestion) && (
        <div className="space-y-4">
          <Nis2ClassificationCard suggestion={orgData.nis2Suggestion as any} />
          <DpiaCard suggestion={orgData.dpiaSuggestion as any} />
        </div>
      )}
    </div>
  );
}

const getScores = cache(async (organizationId: string) => {
  const publishedPoliciesScore = await getPublishedPoliciesScore(organizationId);
  const doneTasksScore = await getDoneTasks(organizationId);
  const peopleScore = await getPeopleScore(organizationId);

  return {
    publishedPoliciesScore,
    doneTasksScore,
    peopleScore,
  };
});

const getControlTasks = cache(async (organizationId: string) => {
  const tasks = await db.task.findMany({
    where: {
      organizationId,
      controls: {
        some: {
          organizationId,
        },
      },
    },
    include: {
      controls: true,
    },
  });

  return tasks;
});

const getOrganizationFindings = cache(async (organizationId: string) => {
  const findings = await db.finding.findMany({
    where: {
      organizationId,
    },
    include: {
      task: {
        select: {
          id: true,
          title: true,
        },
      },
    },
    orderBy: [
      { status: 'asc' },
      { createdAt: 'desc' },
    ],
  });

  return findings;
});
