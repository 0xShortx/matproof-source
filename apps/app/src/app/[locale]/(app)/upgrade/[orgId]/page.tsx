import { getSelfServePlan, previewCheckoutTrial } from '@/lib/pricing';
import { auth } from '@/utils/auth';
import { db } from '@db/server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { PlanSelection } from './plan-selection';
import { UpgradePageTracking } from './UpgradePageTracking';

interface PageProps {
  params: Promise<{
    orgId: string;
    locale: string;
  }>;
}

export default async function UpgradePage({ params }: PageProps) {
  const { orgId, locale } = await params;

  const requestHeaders = await headers();

  const authSession = await auth.api.getSession({
    headers: requestHeaders,
  });

  if (!authSession?.user?.id) {
    redirect(`/${locale}/sign-in`);
  }

  const member = await db.member.findFirst({
    where: {
      organizationId: orgId,
      userId: authSession.user.id,
      deactivated: false,
    },
    include: {
      organization: true,
    },
  });

  if (!member) {
    redirect(`/${locale}/`);
  }

  const currentActiveOrgId = authSession.session.activeOrganizationId;
  if (!currentActiveOrgId || currentActiveOrgId !== orgId) {
    try {
      await auth.api.setActiveOrganization({
        headers: requestHeaders,
        body: {
          organizationId: orgId,
        },
      });
    } catch (error) {
      console.error('[UpgradePage] Failed to sync activeOrganizationId:', error);
    }
  }

  const org = member.organization;
  const currentPlan = org.plan ?? 'free';
  const trialExpired = org.trialEndsAt ? org.trialEndsAt < new Date() : false;

  const billing = await db.organizationBilling.findUnique({
    where: { organizationId: orgId },
  });
  const cardCollected = billing?.cardCollected ?? false;
  const hasSubscription = !!billing?.stripeSubscriptionId;

  const frameworkInstances = await db.frameworkInstance.findMany({
    where: { organizationId: orgId },
    include: {
      framework: { select: { name: true } },
    },
  });
  const frameworkNames = frameworkInstances.map((fi) => fi.framework.name);

  // Plan that fits this company (Decisions §2): size + frameworks.
  const recommendedPlan = getSelfServePlan({
    employeeCount: org.employeeCount,
    frameworkCount: frameworkNames.length,
  });

  // What the checkout will do with the trial (mirrors the API rule).
  const trialPreview = previewCheckoutTrial({
    now: new Date(),
    trialEndsAt: org.trialEndsAt,
    hasAccess: org.hasAccess,
    hadSubscription: hasSubscription,
  });

  // A card trial (or paid sub) that is live: the dashboard is open to them.
  const canGoBack = org.hasAccess && !(trialExpired && !cardCollected);

  // A live (trialing or paid) compliance subscription. Plan changes then go
  // through the Stripe portal, never a second checkout (= second subscription).
  const subscriptionLive = org.hasAccess && cardCollected && hasSubscription;

  return (
    <>
      <UpgradePageTracking />
      <div className="min-h-[calc(100dvh-4rem)] flex flex-col">
        <div className="flex-1 bg-gradient-to-b from-muted/30 via-background to-muted/20">
          <PlanSelection
            orgId={orgId}
            currentPlan={currentPlan}
            cardCollected={cardCollected}
            hasSubscription={hasSubscription}
            subscriptionLive={subscriptionLive}
            trialExpired={trialExpired}
            canGoBack={canGoBack}
            frameworkNames={frameworkNames}
            employeeCount={org.employeeCount}
            recommendedPlan={recommendedPlan}
            customMonthlyPriceCents={org.monthlyPriceCents}
            trialPreview={
              trialPreview.kind === 'charge_today'
                ? { kind: 'charge_today' }
                : { kind: trialPreview.kind, chargeDate: trialPreview.chargeDate.toISOString() }
            }
          />
        </div>

        <footer className="border-t bg-muted/30 py-8 px-4">
          <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-6">
              <span>VantarGroup LLC</span>
              <a href="https://matproof.com/privacy" className="hover:text-foreground transition-colors">Privacy</a>
              <a href="https://matproof.com/terms" className="hover:text-foreground transition-colors">Terms</a>
            </div>
            <div className="flex items-center gap-4">
              <span>Questions? <a href="mailto:malte@matproof.com" className="text-foreground hover:underline">malte@matproof.com</a></span>
            </div>
          </div>
        </footer>
      </div>
    </>
  );
}
