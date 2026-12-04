import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { redirect } from 'next/navigation';
import { steps } from '../../setup/lib/constants';
import type { IdentityProvider } from '../../setup/lib/types';
import { PostPaymentOnboarding } from '../components/PostPaymentOnboarding';

interface OnboardingPageProps {
  params: Promise<{ orgId: string; locale: string }>;
}

export default async function OnboardingPage({ params }: OnboardingPageProps) {
  const { orgId, locale } = await params;

  // Get headers once to avoid multiple async calls
  const requestHeaders = await headers();

  // Get current user
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!session?.user?.id) {
    redirect(`/${locale}/auth`);
  }

  // Verify membership BEFORE syncing activeOrganizationId
  const organization = await db.organization.findFirst({
    where: {
      id: orgId,
      members: {
        some: {
          userId: session.user.id,
        },
      },
    },
    include: {
      context: {
        where: {
          tags: {
            has: 'onboarding',
          },
        },
      },
    },
  });

  if (!organization) {
    notFound();
  }

  // Card-upfront trial: a self-serve org gets access only after Stripe
  // checkout. Without this gate a user could open /onboarding directly and
  // start the AI setup without a card. Older orgs keep their old flow.
  if (
    !organization.hasAccess &&
    !organization.isDemo &&
    organization.createdAt >= new Date('2026-10-28T00:00:00Z')
  ) {
    redirect(`/${locale}/upgrade/${orgId}`);
  }

  // Sync activeOrganizationId only after membership is verified
  const currentActiveOrgId = session.session.activeOrganizationId;
  if (!currentActiveOrgId || currentActiveOrgId !== orgId) {
    try {
      await auth.api.setActiveOrganization({
        headers: requestHeaders,
        body: {
          organizationId: orgId,
        },
      });
    } catch (error) {
      console.error('[OnboardingPage] Failed to sync activeOrganizationId:', error);
    }
  }

  // Check if already completed onboarding
  if (organization.onboardingCompleted) {
    redirect(`/${locale}/${orgId}/`);
  }

  // Show-before-sell: onboarding is reachable regardless of payment state.
  // Trial expiry and action-gating are the conversion points, not this entry check.

  // Convert context to initial data format
  const initialData: Record<string, any> = {};
  organization.context.forEach((ctx) => {
    // Map questions back to field keys (this is a bit hacky but works)
    if (ctx.question.includes('framework')) {
      initialData.frameworkIds = ctx.answer.split(', ');
    }
  });

  // Local-only: prefill onboarding fields to speed up development
  const hdrs = await headers();
  const host = hdrs.get('host') || '';
  const isLocal =
    process.env.NODE_ENV !== 'production' ||
    host.includes('localhost') ||
    host.startsWith('127.0.0.1') ||
    host.startsWith('::1');

  if (isLocal) {
    Object.assign(initialData, {
      describe:
        initialData.describe ||
        'Matproof is a compliance management platform for EU and UK ' +
        'organisations working to DORA, NIS2 and ISO 27001.',
      industry: initialData.industry || 'SaaS',
      teamSize: initialData.teamSize || '1-10',
      devices: initialData.devices || 'Personal laptops',
      authentication: initialData.authentication || 'Google Workspace',
      software:
        initialData.software || 'Rippling, HubSpot, Slack, Notion, Linear, GitHub, Figma, Stripe',
      workLocation: initialData.workLocation || 'Fully remote',
      infrastructure: initialData.infrastructure || 'AWS, Vercel',
      dataTypes: initialData.dataTypes || 'Employee data',
      geo: initialData.geo || 'North America,Europe (EU)',
    });
  }

  // Connect step pre-pick: the /setup answer (Organization.identityProvider),
  // else the older `authentication` onboarding answer if one exists.
  const authQuestion = steps.find((step) => step.key === 'authentication')?.question;
  const authAnswer =
    organization.context.find((ctx) => ctx.question === authQuestion)?.answer ?? '';
  const preferredProvider: IdentityProvider =
    organization.identityProvider === 'google-workspace' ||
    organization.identityProvider === 'microsoft-365' ||
    organization.identityProvider === 'other'
      ? organization.identityProvider
      : authAnswer.includes('Google Workspace')
        ? 'google-workspace'
        : authAnswer.includes('Microsoft 365')
          ? 'microsoft-365'
          : 'other';

  // Cancel onboarding needs another finished org to fall back to.
  const otherOrgCount = await db.member.count({
    where: {
      userId: session.user.id,
      organizationId: { not: orgId },
      deactivated: false,
      organization: { onboardingCompleted: true, hasAccess: true },
    },
  });

  return (
    <PostPaymentOnboarding
      organization={organization}
      initialData={initialData}
      userEmail={session.user.email}
      preferredProvider={preferredProvider}
      hasOtherOrgs={otherOrgCount > 0}
    />
  );
}
