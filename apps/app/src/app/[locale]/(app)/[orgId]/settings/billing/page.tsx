import { serverApi } from '@/lib/api-server';
import { db } from '@db/server';
import { hasModule } from '@matproof/db';
import { Button } from '@matproof/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { PLAN_LIMITS, PRICING_DEFAULTS } from '@/lib/pricing';
import { BillingActions } from './billing-actions';

interface BillingPageProps {
  params: Promise<{ locale: string; orgId: string }>;
  searchParams: Promise<{ success?: string; session_id?: string }>;
}

interface SubscriptionStatus {
  hasSubscription: boolean;
  status?: string;
  tier?: 'starter' | 'growth' | 'custom';
  includedRunsPerPeriod?: number;
  runsThisPeriod?: number;
  currentPeriodEnd?: string;
}

const PENTEST_TIER_MONTHLY: Record<'starter' | 'growth' | 'custom', string> = {
  starter: '€299/mo',
  growth: '€799/mo',
  custom: '—',
};

type PlanKey = 'free' | 'starter' | 'professional' | 'enterprise';

const PLAN_LABEL_KEYS: Record<PlanKey, string> = {
  free: 'planFree',
  starter: 'planStarter',
  professional: 'planProfessional',
  enterprise: 'planEnterprise',
};

function UsageBar({
  label,
  current,
  max,
  unlimitedLabel,
}: {
  label: string;
  current: number;
  max: number;
  unlimitedLabel: string;
}) {
  const isUnlimited = !Number.isFinite(max);
  const percentage = isUnlimited ? 0 : max > 0 ? Math.min((current / max) * 100, 100) : 0;
  const isNearLimit = percentage >= 80;
  const isAtLimit = percentage >= 100;

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">
          {current}/{isUnlimited ? unlimitedLabel : max}
        </span>
      </div>
      <div className="h-2 rounded-full bg-muted overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${
            isAtLimit
              ? 'bg-red-500'
              : isNearLimit
                ? 'bg-yellow-500'
                : 'bg-primary'
          }`}
          style={{ width: isUnlimited ? '0%' : `${percentage}%` }}
        />
      </div>
    </div>
  );
}

export default async function BillingPage({ params, searchParams }: BillingPageProps) {
  const { locale, orgId } = await params;
  const { success, session_id } = await searchParams;
  const t = await getTranslations({ locale, namespace: 'billing' });

  let successMessage: string | null = null;
  let errorMessage: string | null = null;

  if (success === 'true' && session_id) {
    const res = await serverApi.post('/v1/pentest-billing/handle-success', { sessionId: session_id }, orgId);
    if (res.error) {
      errorMessage = res.error;
    } else {
      successMessage = t('subscriptionActivated');
    }
  }

  const statusRes = await serverApi.get<SubscriptionStatus>('/v1/pentest-billing/status', orgId);
  const subscription = statusRes.data;

  // Fetch organization plan and usage data
  const org = await db.organization.findUnique({
    where: { id: orgId },
    select: {
      plan: true,
      hasPentestAccess: true,
      _count: {
        select: {
          frameworkInstances: true,
          members: true,
          integrationConnections: true,
        },
      },
    },
  });

  const plan = (org?.plan ?? 'free') as PlanKey;
  const isFreePlan = plan === 'free';
  const limits = PLAN_LIMITS[plan];
  const pricing = PRICING_DEFAULTS[plan];
  const frameworkCount = org?._count.frameworkInstances ?? 0;
  const memberCount = org?._count.members ?? 0;
  const integrationCount = org?._count.integrationConnections ?? 0;

  // Show ALL available premium add-on modules with their status. Add-ons are
  // sales-assisted (admin-activated) — Active ones are live; the rest show a
  // "Contact us to enable" CTA. No self-serve management here yet.
  const ADDON_DISPLAY = [
    { key: 'cloud-posture', label: 'Cloud Security Posture', blurb: 'CSPM across AWS, Azure & GCP — misconfigs as framework evidence.' },
    { key: 'shadow-ai-discovery', label: 'Shadow AI Discovery', blurb: 'Find AI tools in use across your org and govern them.' },
    { key: 'threat-led-testing', label: 'Threat-Led Scenario Testing', blurb: 'Run ATT&CK kill-chains for DORA Art. 25 scenario testing.' },
    { key: 'confidential-inference', label: 'Confidential AI Mode', blurb: 'EU attested-enclave inference — no data leaves the enclave.' },
  ] as const;
  const addons = await Promise.all(
    ADDON_DISPLAY.map(async (m) => ({ ...m, active: await hasModule(db, orgId, m.key) })),
  );

  return (
    <div className="space-y-6">
      {successMessage && (
        <div className="rounded-md bg-green-50 border border-green-200 p-4 text-green-800 text-sm">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-md bg-red-50 border border-red-200 p-4 text-red-800 text-sm">
          {errorMessage}
        </div>
      )}

      {/* Current Plan */}
      <Card>
        <CardHeader>
          <CardTitle>{t('currentPlanTitle')}</CardTitle>
          <CardDescription>
            {isFreePlan
              ? t('currentPlanFreeDescription')
              : t('currentPlanPaidDescription', {
                  plan: t(PLAN_LABEL_KEYS[plan]),
                  price: pricing.monthly
                    ? t('currentPlanMonthlyPrice', { amount: pricing.monthly })
                    : t('currentPlanCustomPricing'),
                })}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-3">
            <UsageBar
              label={t('usageFrameworks')}
              current={frameworkCount}
              max={limits.maxFrameworks}
              unlimitedLabel={t('usageUnlimited')}
            />
            <UsageBar
              label={t('usageTeamMembers')}
              current={memberCount}
              max={limits.maxEmployees}
              unlimitedLabel={t('usageUnlimited')}
            />
            <UsageBar
              label={t('usageIntegrations')}
              current={integrationCount}
              max={limits.maxIntegrations}
              unlimitedLabel={t('usageUnlimited')}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Link href={`/upgrade/${orgId}`}>
              <Button type="button" variant="default">
                {isFreePlan ? t('upgradeToUnlockMore') : t('upgradePlan')}
              </Button>
            </Link>
            {!isFreePlan && subscription?.hasSubscription && (
              <>
                <BillingActions
                  orgId={orgId}
                  action="portal"
                  product="compliance"
                  label={t('managePaymentMethod')}
                />
                <BillingActions
                  orgId={orgId}
                  action="cancel"
                  product="compliance"
                  label={t('cancelSubscription')}
                />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Payment & Billing */}
      <Card>
        <CardHeader>
          <CardTitle>{t('paymentTitle')}</CardTitle>
          <CardDescription>{t('paymentDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          {isFreePlan ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('freePlanUpgradePrompt')}</p>
              <Link href={`/upgrade/${orgId}`}>
                <Button type="button" variant="outline" size="sm">
                  {t('viewPlans')}
                </Button>
              </Link>
            </div>
          ) : subscription?.hasSubscription ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('stripeConnected')}</p>
              <BillingActions
                orgId={orgId}
                action="portal"
                product="compliance"
                label={t('managePaymentMethod')}
              />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t('paymentWillBeSetUp')}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Add-ons (read-only — sales-assisted activation) */}
      <Card>
        <CardHeader>
          <CardTitle>Add-ons</CardTitle>
          <CardDescription>
            Premium modules you can add to your workspace. Active ones are live; to enable the rest,
            email{' '}
            <a href="mailto:support@matproof.com?subject=Matproof%20add-ons" className="text-primary underline">
              support@matproof.com
            </a>
            .
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {addons.map((a) => (
              <li key={a.key} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{a.label}</p>
                  <p className="text-xs text-muted-foreground">{a.blurb}</p>
                </div>
                {a.active ? (
                  <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    Active
                  </span>
                ) : (
                  <a
                    href={`mailto:support@matproof.com?subject=${encodeURIComponent(`Enable ${a.label}`)}`}
                    className="shrink-0 text-xs font-medium text-primary underline"
                  >
                    Contact us to enable
                  </a>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t('pentestTitle')}</CardTitle>
          <CardDescription>{t('pentestDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {subscription?.hasSubscription && subscription.status === 'active' ? (
            (() => {
              const tier = subscription.tier ?? 'custom';
              const tierLabel = t(
                tier === 'starter'
                  ? 'tierStarter'
                  : tier === 'growth'
                    ? 'tierGrowth'
                    : 'tierCustom',
              );
              const monthly = PENTEST_TIER_MONTHLY[tier];
              return (
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('plan')}</span>
                    <span className="font-medium">
                      {tierLabel}
                      {monthly !== '—' && (
                        <span className="text-muted-foreground"> · {monthly}</span>
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('status')}</span>
                    <span className="font-medium capitalize text-green-600">{subscription.status}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('includedRunsPerPeriod')}</span>
                    <span className="font-medium">{subscription.includedRunsPerPeriod}</span>
                  </div>
                  {subscription.runsThisPeriod !== undefined && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('runsUsedThisPeriod')}</span>
                      <span className="font-medium">
                        {subscription.runsThisPeriod} / {subscription.includedRunsPerPeriod}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">{t('additionalRuns')}</span>
                    <span className="font-medium">{t('overageLabel')}</span>
                  </div>
                  {subscription.currentPeriodEnd && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">{t('periodEnds')}</span>
                      <span className="font-medium">
                        {new Date(subscription.currentPeriodEnd).toLocaleDateString(locale)}
                      </span>
                    </div>
                  )}
                  <div className="pt-2">
                    <BillingActions
                      orgId={orgId}
                      action="portal"
                      product="pentest"
                      label={t('changePlanPentest')}
                      variant="outline"
                      size="sm"
                    />
                  </div>
                </div>
              );
            })()
          ) : org?.hasPentestAccess ? (
            // Access granted outside Stripe (admin toggle, invite, trial). The
            // upgrade page redirects such orgs straight to the pentest
            // dashboard, so offering "View pentest plans" here sent the
            // customer in a loop without ever reaching a checkout.
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('pentestManualActiveMsg')}</p>
              <Link href={`/${orgId}/security/penetration-tests`}>
                <Button type="button" variant="outline" size="sm">
                  {t('openPentests')}
                </Button>
              </Link>
            </div>
          ) : subscription?.hasSubscription && subscription.status === 'cancelled' ? (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('pentestCancelledMsg')}</p>
              <Link href={`/upgrade/${orgId}/pentest`}>
                <Button type="button" variant="default" size="sm">
                  {t('resubscribe')}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{t('pentestNoSubMsg')}</p>
              <Link href={`/upgrade/${orgId}/pentest`}>
                <Button type="button" variant="default" size="sm">
                  {t('viewPentestPlans')}
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive border">
        <CardHeader>
          <CardTitle>{t('closeAccountTitle')}</CardTitle>
          <CardDescription>{t('closeAccountDescription')}</CardDescription>
        </CardHeader>
        <CardContent>
          <Link href={`/${orgId}/settings/billing/close`}>
            <Button type="button" variant="outline">
              {t('closeAccountButton')}
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Billing',
  };
}
