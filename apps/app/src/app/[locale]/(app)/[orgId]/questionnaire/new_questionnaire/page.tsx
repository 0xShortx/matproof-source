import { AppOnboarding } from '@/components/app-onboarding';
import PageWithBreadcrumb from '@/components/pages/PageWithBreadcrumb';
import { PLAN_LIMITS } from '@/lib/pricing';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { PublishCorePoliciesCard } from '../components/PublishCorePoliciesCard';
import { QuestionnaireParser } from '../components/QuestionnaireParser';
import { getPublishGate } from '../lib/publish-gate';

export default async function NewQuestionnairePage({
  params,
}: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId: organizationId } = await params;

  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    return notFound();
  }

  // Verify membership (URL orgId is source of truth — see questionnaire/page.tsx).
  const member = await db.member.findFirst({
    where: {
      userId: session.user.id,
      organizationId,
      deactivated: false,
    },
    select: { id: true },
  });

  if (!member) {
    return notFound();
  }

  // Plan-tier gate (replaces the legacy 'ai-vendor-questionnaire' flag —
  // see PR #95, 2026-05-06). Mirrors the parent /questionnaire page.
  const orgForPlan = await db.organization.findUnique({
    where: { id: organizationId },
    select: { plan: true },
  });
  const plan = (orgForPlan?.plan ?? 'free') as keyof typeof PLAN_LIMITS;
  if (PLAN_LIMITS[plan].maxQuestionnairesPerMonth === 0) {
    redirect(`/upgrade/${organizationId}`);
  }

  // Check if organization has published policies
  const hasPublishedPolicies = await checkPublishedPolicies(organizationId);

  // Show onboarding if no published policies exist
  if (!hasPublishedPolicies) {
    const publishGate = await getPublishGate({ organizationId, userId: session.user.id });
    return (
      <PageWithBreadcrumb
        breadcrumbs={[
          { label: 'Overview', href: `/${organizationId}/questionnaire` },
          { label: 'New Questionnaire', current: true },
        ]}
      >
        <PublishCorePoliciesCard organizationId={organizationId} gate={publishGate} />
        <AppOnboarding
          title={'Security Questionnaire'}
          description={
            "Automatically answer security questionnaires with the information we have about your company. Upload questionnaires from vendors and we'll extract the questions and provide answers based on your policies and organizational details."
          }
          // No CTA here: PublishCorePoliciesCard above is the one action.
          imageSrcLight="/questionaire/tmp-questionaire-empty-state.png"
          imageSrcDark="/questionaire/tmp-questionaire-empty-state.png"
          imageAlt="Security Questionnaire"
          faqs={[
            {
              questionKey: 'What is a security questionnaire?',
              answerKey:
                "A security questionnaire is a document used by vendors and partners to assess your organization's security practices and compliance posture.",
            },
            {
              questionKey: 'Why do I need published policies?',
              answerKey:
                "Published policies are used to get accurate answers. The system uses your organization's policies and context to answer questionnaire questions automatically.",
            },
            {
              questionKey: 'How does it work?',
              answerKey:
                'Upload a questionnaire file. Matproof extracts the questions and finds answers based on your published policies and context. You can review and edit answers before exporting.',
            },
          ]}
        />
      </PageWithBreadcrumb>
    );
  }

  return (
    <PageWithBreadcrumb
      breadcrumbs={[
        { label: 'Security Questionnaire', href: `/${organizationId}/questionnaire` },
        { label: 'New Questionnaire', current: true },
      ]}
    >
      <QuestionnaireParser />
    </PageWithBreadcrumb>
  );
}

const checkPublishedPolicies = async (organizationId: string): Promise<boolean> => {
  const count = await db.policy.count({
    where: {
      organizationId,
      status: 'published',
      isArchived: false,
    },
  });

  return count > 0;
};

