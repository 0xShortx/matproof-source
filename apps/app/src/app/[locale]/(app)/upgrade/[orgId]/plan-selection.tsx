'use client';

import { api } from '@/lib/api-client';
import {
  ENTERPRISE_CONTACT_URL,
  getFairPriceSteps,
  getSelfServeChargeAmount,
  SELF_SERVE_FAIR_PRICE,
  SELF_SERVE_PLAN_RULES,
  type SelfServeCheckoutPlan,
  type SelfServePlan,
} from '@/lib/pricing';
import { trackEvent } from '@/utils/tracking';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Switch } from '@matproof/ui/switch';
import { ArrowLeft, Check, Gift, Loader2, Lock, ShieldCheck, Zap } from 'lucide-react';
import { useLocale } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

type PlanKey = SelfServeCheckoutPlan;
type Interval = 'monthly' | 'yearly';

interface Tier {
  id: PlanKey;
  name: string;
  tagline: string;
  features: string[];
}

const TIERS: Tier[] = [
  {
    id: 'starter',
    name: 'Starter',
    tagline: `1 framework, up to ${SELF_SERVE_PLAN_RULES.starter.maxEmployees} people`,
    features: [
      '1 framework (DORA, NIS2, GDPR, ISO 27001…)',
      'Up to 10 team members',
      '10 integration connectors',
      '5 vendor questionnaires / month',
      'AI policy generator + template library',
      'Email support · persistent customer data stored in the EU',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    tagline: `Up to 3 frameworks, up to ${SELF_SERVE_PLAN_RULES.professional.maxEmployees} people`,
    features: [
      'Everything in Starter, plus:',
      'Up to 3 frameworks (e.g. NIS2 + DORA + ISO 27001)',
      'Up to 50 team members',
      '100 integration connectors',
      '50 vendor questionnaires / month',
      'Vendor risk management + TPRM scoring',
      'Public trust center',
      'Priority support',
    ],
  },
];

const PLAN_LABEL: Record<SelfServePlan, string> = {
  starter: 'Starter',
  professional: 'Professional',
  enterprise: 'Enterprise',
};

const formatEUR = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 });

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export type TrialPreviewProp =
  | { kind: 'new_trial' | 'finish_app_trial'; chargeDate: string }
  | { kind: 'charge_today' };

interface Props {
  orgId: string;
  currentPlan: string;
  cardCollected: boolean;
  hasSubscription: boolean;
  subscriptionLive: boolean;
  trialExpired: boolean;
  canGoBack: boolean;
  frameworkNames: string[];
  employeeCount: number | null;
  recommendedPlan: SelfServePlan;
  customMonthlyPriceCents: number | null;
  trialPreview: TrialPreviewProp;
}

export function PlanSelection({
  orgId,
  currentPlan,
  hasSubscription,
  subscriptionLive,
  trialExpired,
  canGoBack,
  frameworkNames,
  employeeCount,
  recommendedPlan,
  customMonthlyPriceCents,
  trialPreview,
}: Props) {
  const [loadingTier, setLoadingTier] = useState<PlanKey | 'portal' | 'offer' | null>(null);
  const [interval, setInterval] = useState<Interval>('monthly');
  const [trialSaveOffer, setTrialSaveOffer] = useState(false);
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const handledSession = useRef<string | null>(null);
  // Set after a successful checkout: shows a short thank-you screen before onboarding.
  const [confirmed, setConfirmed] = useState<{
    plan?: string;
    trialing?: boolean;
    trialEndsAt?: string | null;
    dest: string;
  } | null>(null);
  const [confirmFailed, setConfirmFailed] = useState(false);
  const isCheckoutReturn =
    !confirmFailed && searchParams.get('success') === 'true' && !!searchParams.get('session_id');

  const frameworkCount = frameworkNames.length;
  const employeesFitStarter =
    employeeCount === null || employeeCount <= SELF_SERVE_PLAN_RULES.starter.maxEmployees;
  const isEnterpriseFit = recommendedPlan === 'enterprise';
  const featuredPlan: PlanKey = recommendedPlan === 'starter' ? 'starter' : 'professional';
  const hasCustomPrice = !!customMonthlyPriceCents && customMonthlyPriceCents > 0;
  // "Pay what is fair": the monthly amount the customer picked per plan (whole EUR).
  const [fairPrice, setFairPrice] = useState<Record<PlanKey, number>>({
    starter: SELF_SERVE_FAIR_PRICE.starter.suggested,
    professional: SELF_SERVE_FAIR_PRICE.professional.suggested,
  });


  // Handle checkout success callback from Stripe.
  useEffect(() => {
    const success = searchParams.get('success');
    const sessionId = searchParams.get('session_id');
    if (success !== 'true' || !sessionId || handledSession.current === sessionId) return;
    handledSession.current = sessionId;
    api
      .post<{
        success: boolean;
        plan?: string;
        trialing?: boolean;
        trialEndsAt?: string | null;
        onboardingCompleted?: boolean;
      }>('/v1/plan-billing/handle-success', { sessionId }, orgId)
      .then((res) => {
        if (res.error) {
          toast.error(res.error);
          setConfirmFailed(true);
          return;
        }
        const data = res.data;
        if (data?.trialing) {
          trackEvent('trial_started_with_card', {
            event_category: 'ecommerce',
            organization_id: orgId,
            plan: data.plan,
            trial_ends_at: data.trialEndsAt,
          });
        } else {
          trackEvent('paid', {
            event_category: 'ecommerce',
            organization_id: orgId,
            plan: data?.plan,
          });
        }
        // Onboarding first if it is not done yet, else the dashboard.
        const dest = data?.onboardingCompleted === false
          ? `/${locale}/onboarding/${orgId}`
          : `/${locale}/${orgId}`;
        setConfirmed({ plan: data?.plan, trialing: data?.trialing, trialEndsAt: data?.trialEndsAt, dest });
      })
      .catch(() => {
        toast.error('Could not process payment. Contact malte@matproof.com.');
        setConfirmFailed(true);
      });
  }, [searchParams, orgId, router, locale]);

  // Rule-based offer: only asks the API when the org had a card trial.
  useEffect(() => {
    if (!hasSubscription || subscriptionLive) return;
    api
      .get<{ trialSave: boolean }>('/v1/plan-billing/offers', orgId)
      .then((res) => setTrialSaveOffer(!!res.data?.trialSave))
      .catch(() => setTrialSaveOffer(false));
  }, [hasSubscription, subscriptionLive, orgId]);

  const startCheckout = async (tier: PlanKey, chosenInterval: Interval, offer?: 'trial_save') => {
    setLoadingTier(offer ? 'offer' : tier);
    trackEvent('checkout_started', {
      event_category: 'ecommerce',
      organization_id: orgId,
      plan: tier,
      interval: chosenInterval,
      recommended_plan: recommendedPlan,
      trial_kind: trialPreview.kind,
      ...(offer && { offer }),
    });
    try {
      const billingUrl = `${window.location.origin}/${locale}/upgrade/${orgId}`;
      const res = await api.post<{ url: string }>(
        '/v1/plan-billing/checkout',
        {
          plan: tier,
          interval: chosenInterval,
          ...(!hasCustomPrice && { monthlyEur: fairPrice[tier] }),
          successUrl: `${billingUrl}?success=true&session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: billingUrl,
          ...(offer && { offer }),
        },
        orgId,
      );
      if (res.data?.url) {
        window.location.href = res.data.url;
        return;
      }
      throw new Error(res.error ?? 'Could not start checkout');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Checkout failed');
      setLoadingTier(null);
    }
  };

  const handleManageSubscription = async () => {
    setLoadingTier('portal');
    try {
      const returnUrl = `${window.location.origin}/${locale}/${orgId}/settings/billing`;
      const res = await api.post<{ url: string }>('/v1/plan-billing/portal', { returnUrl }, orgId);
      if (res.data?.url) {
        window.location.href = res.data.url;
        return;
      }
      throw new Error(res.error ?? 'Could not open billing portal');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not open billing portal');
      setLoadingTier(null);
    }
  };

  const amountFor = (tier: PlanKey, i: Interval = interval) =>
    getSelfServeChargeAmount(tier, i, hasCustomPrice ? customMonthlyPriceCents : fairPrice[tier] * 100);

  // "€0 today. On <date> we charge €X. We email you 3 days and 1 day before. Cancel in 1 click."
  const chargeText = (tier: PlanKey) => {
    const amount = `€${formatEUR(amountFor(tier))}`;
    const per = interval === 'yearly' ? ' per year' : ' per month';
    if (trialPreview.kind === 'charge_today') {
      return `You pay ${amount}${per} today. Cancel any time in 1 click.`;
    }
    return `€0 today. On ${formatDate(trialPreview.chargeDate)} we charge ${amount}${per}. We email you 3 days and 1 day before. Cancel in 1 click.`;
  };

  const fitSentence = (() => {
    const people = employeeCount ? `${employeeCount} people` : null;
    const fw = `${frameworkCount} framework${frameworkCount === 1 ? '' : 's'}`;
    const who = [people, fw].filter(Boolean).join(', ');
    if (isEnterpriseFit) return `${who} → Enterprise`;
    const plan = recommendedPlan as PlanKey;
    return `${who} → ${PLAN_LABEL[plan]} €${formatEUR(amountFor(plan, 'monthly'))}/mo`;
  })();

  const heading =
    trialPreview.kind === 'new_trial'
      ? 'Start your 14-day free trial'
      : trialExpired
        ? 'Reactivate your compliance program'
        : 'Pick your plan';
  const subheading =
    trialPreview.kind === 'new_trial'
      ? 'Add a card to start. €0 today, nothing is charged during the trial, and you can cancel in 1 click.'
      : trialPreview.kind === 'finish_app_trial'
        ? `Your trial keeps running until ${formatDate(trialPreview.chargeDate)}. No second trial, no charge before that date.`
        : 'Pick a plan to keep your controls, evidence, and policies — pick up exactly where you left off.';

  // Starter is offered when the team size fits. With more than one framework
  // the user can still pick it and keep one framework (simple inline choice).
  const showTier = (tier: PlanKey) => (tier === 'starter' ? employeesFitStarter : true);

  if (confirmed) {
    const planName = confirmed.plan && confirmed.plan in PLAN_LABEL
      ? PLAN_LABEL[confirmed.plan as SelfServePlan]
      : 'Your plan';
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-6 py-20 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <Check className="h-6 w-6 text-primary" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">
            {confirmed.trialing ? 'Thank you. Your 14-day trial is active.' : `Thank you. ${planName} is active.`}
          </h1>
          {confirmed.trialing && confirmed.trialEndsAt ? (
            <p className="text-muted-foreground">
              {planName} plan. €0 today. The first charge is on {formatDate(confirmed.trialEndsAt)}. We email
              you 3 days and 1 day before, and you can cancel in 1 click.
            </p>
          ) : (
            <p className="text-muted-foreground">Your receipt is on its way by email.</p>
          )}
        </div>
        <div className="w-full rounded-lg border p-4 text-left text-sm">
          <p className="font-medium">Next: 2 quick questions</p>
          <p className="mt-1 text-muted-foreground">
            Then your first results: a sample security questionnaire answered from your policies, and your
            trust page.
          </p>
        </div>
        <Button size="lg" onClick={() => router.push(confirmed.dest)}>
          Start setup →
        </Button>
      </div>
    );
  }

  if (isCheckoutReturn) {
    return (
      <div className="flex items-center justify-center gap-2 py-32 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Confirming your payment…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-10 py-12 px-4">
      {canGoBack && (
        <div>
          <button
            onClick={() => router.push(`/${locale}/${orgId}`)}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to dashboard
          </button>
        </div>
      )}

      {/* Hero */}
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border bg-background px-3 py-1 text-xs">
          <ShieldCheck className="h-3.5 w-3.5" />
          Matproof · Continuous compliance for EU + UK
        </div>
        <h1 className="text-4xl font-bold tracking-tight">{heading}</h1>
        <p className="text-muted-foreground max-w-2xl mx-auto">{subheading}</p>
        {trialPreview.kind === 'new_trial' && (
          <p className="text-sm text-muted-foreground">
            Not ready for a card?{' '}
            <a
              href={`/${locale}/demo`}
              onClick={() => trackEvent('upgrade_sandbox_exit_clicked', { organization_id: orgId })}
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              Look around a sample workspace first, no card →
            </a>
          </p>
        )}
      </div>

      {/* The plan that fits */}
      <div className="rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-center">
        <Zap className="inline h-4 w-4 text-primary mr-1.5 -mt-0.5" />
        Your plan: <strong>{fitSentence}</strong>
        {frameworkCount > 0 && (
          <span className="text-muted-foreground"> ({frameworkNames.join(' + ')})</span>
        )}
        {hasCustomPrice && (
          <span className="block mt-1 text-muted-foreground">
            Your custom price: €{formatEUR(customMonthlyPriceCents! / 100)} / month.
          </span>
        )}
      </div>

      {/* Enterprise: talk to us, Professional checkout still offered below */}
      {isEnterpriseFit && (
        <Card className="border-primary">
          <CardHeader>
            <CardTitle className="text-lg">Your company fits Enterprise</CardTitle>
            <CardDescription>
              More than {SELF_SERVE_PLAN_RULES.professional.maxEmployees} people or more than{' '}
              {SELF_SERVE_PLAN_RULES.professional.maxFrameworks} frameworks. Talk to us for a price that
              fits. You can also start on Professional now and move up later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <a href={ENTERPRISE_CONTACT_URL} target="_blank" rel="noreferrer">
                Talk to us
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Trial-save offer (only when the API says the org qualifies) */}
      {trialSaveOffer && (
        <Card className="border-green-300 bg-green-50/50">
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Gift className="h-4 w-4 text-green-700" /> One-time offer: 20% off your first year
            </CardTitle>
            <CardDescription>
              You connected your systems during the trial. Keep going on a yearly plan and save 20% in
              year one. This offer shows once.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              disabled={loadingTier !== null}
              onClick={() => void startCheckout(featuredPlan, 'yearly', 'trial_save')}
            >
              {loadingTier === 'offer' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                `Claim offer on ${PLAN_LABEL[featuredPlan]} yearly`
              )}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Billing interval toggle */}
      <div className="flex items-center justify-center gap-3">
        <span
          className={`text-sm font-medium transition-colors ${
            interval === 'monthly' ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          Monthly
        </span>
        <Switch
          checked={interval === 'yearly'}
          onCheckedChange={(checked) => setInterval(checked ? 'yearly' : 'monthly')}
        />
        <span
          className={`text-sm font-medium transition-colors ${
            interval === 'yearly' ? 'text-foreground' : 'text-muted-foreground'
          }`}
        >
          Yearly
        </span>
        <Badge className="bg-green-100 text-green-700 border-green-200 text-xs font-medium hover:bg-green-100">
          2 months free
        </Badge>
      </div>

      {/* Plan cards */}
      <div className="grid gap-6 md:grid-cols-2">
        {TIERS.filter((t) => showTier(t.id)).map((tier) => {
          const featured = tier.id === featuredPlan;
          // Live (trialing or paid) subscription → buttons open the Stripe
          // portal; a checkout here would create a second subscription.
          const paidCurrent = subscriptionLive;
          const buttonLoading = loadingTier === tier.id;
          const monthlyEquivalent =
            interval === 'yearly' ? amountFor(tier.id, 'yearly') / 12 : amountFor(tier.id, 'monthly');
          const starterNeedsFewerFrameworks =
            tier.id === 'starter' && frameworkCount > SELF_SERVE_PLAN_RULES.starter.maxFrameworks;

          return (
            <Card
              key={tier.id}
              className={featured ? 'border-primary shadow-lg relative ring-2 ring-primary/20' : 'relative'}
            >
              {featured && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-0.5 text-xs font-medium text-primary-foreground">
                    <Zap className="h-3 w-3" /> Fits your company
                  </span>
                </div>
              )}
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="text-2xl">{tier.name}</CardTitle>
                    <CardDescription>{tier.tagline}</CardDescription>
                  </div>
                  {paidCurrent && tier.id === currentPlan && (
                    <span className="rounded-full border bg-background px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground shrink-0">
                      Current
                    </span>
                  )}
                </div>
                <div className="pt-3">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-bold">€{formatEUR(Math.round(monthlyEquivalent))}</span>
                    <span className="text-muted-foreground text-sm">/ month</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    {interval === 'yearly'
                      ? `€${formatEUR(amountFor(tier.id, 'yearly'))} billed yearly`
                      : 'Billed monthly'}
                    {hasCustomPrice
                      ? ' · custom price'
                      : interval === 'yearly'
                        ? ` · save €${formatEUR(amountFor(tier.id, 'monthly') * 12 - amountFor(tier.id, 'yearly'))}/yr`
                        : ''}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {!hasCustomPrice && !paidCurrent && (
                  <div className="space-y-2">
                    <p className="text-xs font-medium">Pay what is fair for you</p>
                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`${tier.name} monthly price`}>
                      {getFairPriceSteps(tier.id).map((eur) => {
                        const selected = fairPrice[tier.id] === eur;
                        const suggested = SELF_SERVE_FAIR_PRICE[tier.id].suggested === eur;
                        return (
                          <button
                            key={eur}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setFairPrice((prev) => ({ ...prev, [tier.id]: eur }))}
                            className={`rounded-md border px-2.5 py-1 text-xs tabular-nums transition-colors ${
                              selected
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-background hover:bg-muted'
                            }`}
                          >
                            €{formatEUR(eur)}
                            {suggested && <span className="ml-1 opacity-80">· Suggested</span>}
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Same product at every price. Pick the amount that fits your budget.
                    </p>
                  </div>
                )}
                <ul className="space-y-2.5 text-sm">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {starterNeedsFewerFrameworks && !paidCurrent && (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Starter covers 1 framework. You picked {frameworkCount} ({frameworkNames.join(' + ')}).
                    Need only one? Choose Starter and keep the one you need; remove the others in
                    Settings → Frameworks.
                  </p>
                )}

                {paidCurrent ? (
                  <Button
                    className="w-full"
                    size="lg"
                    variant="outline"
                    disabled={loadingTier !== null}
                    onClick={() => void handleManageSubscription()}
                  >
                    {loadingTier === 'portal' ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : tier.id === currentPlan ? (
                      'Manage subscription'
                    ) : (
                      `Switch to ${tier.name} in billing`
                    )}
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <Button
                      className="w-full"
                      size="lg"
                      variant={featured ? 'default' : 'outline'}
                      disabled={loadingTier !== null}
                      onClick={() => void startCheckout(tier.id, interval)}
                    >
                      {buttonLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : trialPreview.kind === 'charge_today' ? (
                        `Subscribe to ${tier.name}`
                      ) : (
                        `Start free trial on ${tier.name}`
                      )}
                    </Button>
                    <p className="text-xs text-center text-muted-foreground">{chargeText(tier.id)}</p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Enterprise (when not already the recommendation) */}
      {!isEnterpriseFit && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Need Enterprise?</CardTitle>
            <CardDescription>
              More than {SELF_SERVE_PLAN_RULES.professional.maxEmployees} people, more than{' '}
              {SELF_SERVE_PLAN_RULES.professional.maxFrameworks} frameworks, several entities, SSO
              (SAML) or a dedicated success manager.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" asChild>
              <a href={ENTERPRISE_CONTACT_URL} target="_blank" rel="noreferrer">
                Talk to us
              </a>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Trust strip */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-6 sm:gap-10 text-xs text-muted-foreground pt-4">
        <span className="flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-green-600" /> SOC 2 compliant infrastructure
        </span>
        <span className="flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5" /> Persistent customer data stored in the EU
        </span>
        <span className="flex items-center gap-1.5">
          <Zap className="h-3.5 w-3.5" /> Cancel in 1 click
        </span>
      </div>
    </div>
  );
}
