import { getFeatureFlags } from '@/app/posthog';
import { APP_AWS_ORG_ASSETS_BUCKET, s3Client } from '@/app/s3';
import { BillingProvider } from '@/components/billing-provider';
import { DemoBanner } from '@/components/demo-banner';
import { TrialBanner } from '@/components/trial-banner';
import { BillingReturnRefresher } from '@/components/billing-return-refresher';
import { TriggerTokenProvider } from '@/components/trigger-token-provider';
import { UpgradeRequiredModal } from '@/components/upgrade-required-modal';
import { getOrganizations } from '@/data/getOrganizations';
import { PLAN_LIMITS } from '@/lib/pricing';
import { auth } from '@/utils/auth';
import { GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Role } from '@db';
import { db } from '@db/server';
import { hasModule } from '@matproof/db';
import * as Sentry from '@sentry/nextjs';
import dynamic from 'next/dynamic';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';
import { ClientAppShellWrapper } from './components/ClientAppShellWrapper';
import { isFeatureEnabled } from '@/lib/feature-flags';

// Helper to safely parse comma-separated roles string
function parseRolesString(rolesStr: string | null | undefined): Role[] {
  if (!rolesStr) return [];
  return rolesStr
    .split(',')
    .map((r) => r.trim())
    .filter((r) => r in Role) as Role[];
}

const HotKeys = dynamic(() => import('@/components/hot-keys').then((mod) => mod.HotKeys), {
  ssr: true,
});

export default async function Layout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId: requestedOrgId } = await params;
  const locale = await getLocale();

  const cookieStore = await cookies();
  const isCollapsed = cookieStore.get('sidebar-collapsed')?.value === 'true';
  const publicAccessToken = cookieStore.get('publicAccessToken')?.value || undefined;

  // Get headers once to avoid multiple async calls
  const requestHeaders = await headers();

  // DEV MODE: Create mock session for local testing
  let session: Awaited<ReturnType<typeof auth.api.getSession>> | null = null;

  if (process.env.NEXT_PUBLIC_SKIP_AUTH === 'true') {
    // Find or create dev user and return mock session
    const devUser = await db.user.findFirst({
      where: { email: 'dev@local.test' },
    });

    if (devUser) {
      const devMember = await db.member.findFirst({
        where: { userId: devUser.id },
        include: { organization: true },
      });

      if (devMember) {
        // Create a mock session object that matches Better Auth's structure
        session = {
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
        console.log('[DEV MODE] Using mock session for user:', devUser.email);
      }
    }
  }

  // Normal auth check if not in dev mode or dev user not found
  if (!session) {
    session = await auth.api.getSession({
      headers: requestHeaders,
    });
  }

  if (!session) {
    console.log('no session');
    return redirect('/auth');
  }

  // First check if the organization exists and load access flags
  const organization = await db.organization.findUnique({
    where: { id: requestedOrgId },
  });

  if (!organization) {
    // Organization doesn't exist
    return redirect('/auth/not-found');
  }

  // Cloud Posture is a table-only module — resolve via the entitlement layer
  // (not the vestigial hasCloudSecurityAccess column) for the nav rail.
  const isCloudPostureEnabled = await hasModule(db, requestedOrgId, 'cloud-posture');

  const member = await db.member.findFirst({
    where: {
      userId: session.user.id,
      organizationId: requestedOrgId,
      deactivated: false,
    },
  });

  if (!member) {
    // User doesn't have access to this organization
    return redirect('/auth/unauthorized');
  }

  // Sync activeOrganizationId BEFORE any redirects that might use it
  // This ensures session.activeOrganizationId is always correct for users with multiple orgs
  const currentActiveOrgId = session.session.activeOrganizationId;
  if (!currentActiveOrgId || currentActiveOrgId !== requestedOrgId) {
    try {
      await auth.api.setActiveOrganization({
        headers: requestHeaders,
        body: {
          organizationId: requestedOrgId,
        },
      });
    } catch (error) {
      console.error('[Layout] Failed to sync activeOrganizationId:', error);
      // Continue anyway - the URL params are the source of truth for this request
    }
  }

  const roles = parseRolesString(member.role);
  const hasAccess =
    roles.includes(Role.owner) || roles.includes(Role.admin) || roles.includes(Role.auditor);

  if (!hasAccess) {
    return redirect(`/${locale}/no-access`);
  }

  // Show-before-sell: dashboard is fully visible during the trial (hasAccess: true on
  // signup). Upgrade is triggered by:
  //   (a) clicking a gated action (UpgradeGate — Checkpoint 2), or
  //   (b) trial expiry with no card on file (hard wall below), or
  //   (c) admin explicitly revoking access via the admin panel (hasAccess: false).
  const orgPlan = organization.plan || 'free';

  // Tag every Sentry event in this request with the org context so we
  // can filter errors by organization + plan in the Sentry UI.
  Sentry.setTag('organizationId', requestedOrgId);
  Sentry.setTag('plan', orgPlan);

  const billing = await db.organizationBilling.findUnique({
    where: { organizationId: requestedOrgId },
  });
  const trialExpired = organization.trialEndsAt && new Date(organization.trialEndsAt) < new Date();

  // Pentest-only customers (paid Sentinel, no compliance plan) are billed
  // via PentestSubscription, NOT OrganizationBilling.stripeSubscriptionId.
  // The compliance-upgrade gates below would otherwise force them to the
  // compliance upgrade page even though they already paid for their product.
  const isPentestOnly = !organization.hasComplianceAccess && organization.hasPentestAccess;

  // Pull pentest subscription status — used both by the onboarding redirect
  // below and passed to BillingProvider so the client-side UpgradeGate
  // doesn't false-positive on paid Sentinel customers (whose Stripe charge
  // lives in PentestSubscription, not OrganizationBilling.cardCollected).
  const pentestSubscription = await db.pentestSubscription.findUnique({
    where: { organizationId: requestedOrgId },
    select: { status: true },
  });
  const hasActivePentestSubscription = pentestSubscription?.status === 'active';

  // No access → upgrade. Three cases land here:
  //   - admin revoked access, or the subscription was deleted;
  //   - a NEW self-serve org that has not finished the card-upfront Stripe
  //     Checkout yet (created with hasAccess:false, no trialEndsAt). An
  //     abandoned checkout returns to /upgrade/[orgId] (cancel_url), and the
  //     upgrade page never redirects back here, so there is no loop.
  // Card trials: Checkout success / the webhook set hasAccess:true,
  // cardCollected:true and trialEndsAt = Stripe trial_end, so none of the
  // walls below fire while the subscription is trialing or active.
  if (!organization.hasAccess) {
    return redirect(`/${locale}/upgrade/${organization.id}`);
  }

  // Legacy no-card app trial expired with no card → upgrade (final conversion wall, compliance flow only)
  if (!isPentestOnly && trialExpired && !billing?.cardCollected) {
    return redirect(`/${locale}/upgrade/${organization.id}`);
  }

  // Hard cross-product gate: pentest-only customers must not see compliance
  // routes. Route them to their pentest dashboard — but only when they're not
  // already there, otherwise the redirect re-fires on its own destination and
  // the browser dies with ERR_TOO_MANY_REDIRECTS. Pathname is set on the
  // request headers by middleware.ts.
  if (isPentestOnly) {
    const pentestPath = `/${locale}/${organization.id}/security/penetration-tests`;
    const currentPath = requestHeaders.get('x-pathname') ?? '';
    if (!currentPath.startsWith(pentestPath)) {
      return redirect(pentestPath);
    }
  }

  // Trial expired with card on file but no compliance subscription and no
  // pentest entitlement → send to upgrade so they can pick a path.
  if (
    !isPentestOnly &&
    trialExpired &&
    billing?.cardCollected &&
    !billing.stripeSubscriptionId &&
    orgPlan !== 'enterprise' &&
    !organization.hasComplianceAccess
  ) {
    return redirect(`/${locale}/upgrade/${organization.id}`);
  }

  // For non-trial, non-enterprise plans: require card on file (compliance flow only)
  if (
    !isPentestOnly &&
    orgPlan !== 'enterprise' &&
    !organization.trialEndsAt &&
    !billing?.cardCollected
  ) {
    return redirect(`/${locale}/upgrade/${organization.id}`);
  }

  // If onboarding is required and user isn't already on onboarding, redirect.
  // Exception: pentest-only buyers (who came in via ?product=pentest) shouldn't be
  // forced through compliance onboarding — they paid for pentests, not compliance.
  // The compliance dashboard for them will show an empty state with a "complete
  // compliance setup" upsell as a soft conversion path.
  if (!organization.onboardingCompleted) {
    if (!hasActivePentestSubscription) {
      return redirect(`/${locale}/onboarding/${organization.id}`);
    }
  }

  const onboarding = await db.onboarding.findFirst({
    where: {
      organizationId: requestedOrgId,
    },
  });

  // Fetch organizations and feature flags for sidebar
  const { organizations } = await getOrganizations();

  // Generate logo URLs for all organizations
  const logoUrls: Record<string, string> = {};
  if (s3Client && APP_AWS_ORG_ASSETS_BUCKET) {
    await Promise.all(
      organizations.map(async (org) => {
        if (org.logo) {
          try {
            const command = new GetObjectCommand({
              Bucket: APP_AWS_ORG_ASSETS_BUCKET,
              Key: org.logo,
            });
            logoUrls[org.id] = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
          } catch {
            // Logo not available
          }
        }
      }),
    );
  }

  // Check feature flags for menu items. Questionnaire is now plan-gated
  // (PLAN_LIMITS.maxQuestionnairesPerMonth) instead of flag-gated, so
  // it's open to any paying tier (and to trial users since trials are
  // assigned plan='starter' on signup).
  const isQuestionnaireEnabled =
    PLAN_LIMITS[orgPlan as keyof typeof PLAN_LIMITS].maxQuestionnairesPerMonth > 0;
  let isTrustNdaEnabled = false;
  let isWebAutomationsEnabled = false;
  let isSecurityEnabled = false;
  if (session?.user?.id) {
    const flags = await getFeatureFlags(session.user.id);
    isTrustNdaEnabled =
      flags['is-trust-nda-enabled'] === true || flags['is-trust-nda-enabled'] === 'true';
    isWebAutomationsEnabled = isFeatureEnabled(
      flags,
      'is-web-automations-enabled',
      process.env.WEB_AUTOMATIONS_ENABLED,
    );
    isSecurityEnabled =
      flags['is-security-enabled'] === true || flags['is-security-enabled'] === 'true';
  }

  // Check auditor role
  const hasAuditorRole = roles.includes(Role.auditor);
  const isOnlyAuditor = hasAuditorRole && roles.length === 1;

  // Active frameworks drive framework-scoped nav (e.g. BSI items show only
  // for IT-Grundschutz orgs, AI Systems only for EU AI Act orgs).
  const frameworkInstances = await db.frameworkInstance.findMany({
    where: { organizationId: organization.id, deletedAt: null },
    select: { framework: { select: { name: true } } },
  });
  const activeFrameworks = [
    ...new Set(frameworkInstances.map((i) => i.framework?.name).filter((n): n is string => !!n)),
  ];

  // User data for navbar
  const user = {
    name: session.user.name,
    email: session.user.email,
    image: session.user.image,
  };

  return (
    <TriggerTokenProvider
      triggerJobId={onboarding?.triggerJobId || undefined}
      initialToken={publicAccessToken || undefined}
    >
      <BillingProvider
        cardCollected={billing?.cardCollected ?? false}
        plan={orgPlan}
        trialEndsAt={organization.trialEndsAt}
        organizationId={requestedOrgId}
        locale={locale}
        hasActivePentestSubscription={hasActivePentestSubscription}
        isDemo={organization.isDemo}
      >
        {organization.isDemo && (
          <DemoBanner organizationId={requestedOrgId} locale={locale} demoExpiresAt={organization.demoExpiresAt} />
        )}
        <TrialBanner organizationId={requestedOrgId} />
        <BillingReturnRefresher organizationId={requestedOrgId} />
        <ClientAppShellWrapper
          organization={organization}
          isCloudPostureEnabled={isCloudPostureEnabled}
          organizations={organizations}
          logoUrls={logoUrls}
          onboarding={onboarding}
          isCollapsed={isCollapsed}
          isQuestionnaireEnabled={isQuestionnaireEnabled}
          isTrustNdaEnabled={isTrustNdaEnabled}
          isWebAutomationsEnabled={isWebAutomationsEnabled}
          isSecurityEnabled={isSecurityEnabled}
          hasAuditorRole={hasAuditorRole}
          isOnlyAuditor={isOnlyAuditor}
          activeFrameworks={activeFrameworks}
          user={user}
        >
          {children}
        </ClientAppShellWrapper>
        <UpgradeRequiredModal />
        <HotKeys />
      </BillingProvider>
    </TriggerTokenProvider>
  );
}
