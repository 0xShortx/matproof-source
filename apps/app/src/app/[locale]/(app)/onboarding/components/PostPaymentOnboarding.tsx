'use client';

import { OnboardingStepInput } from '@/app/[locale]/(app)/setup/components/OnboardingStepInput';
import { steps as allSteps } from '@/app/[locale]/(app)/setup/lib/constants';
import type { IdentityProvider } from '@/app/[locale]/(app)/setup/lib/types';
import { AnimatedWrapper } from '@/components/animated-wrapper';
import { LogoSpinner } from '@/components/logo-spinner';
import { trackEvent } from '@/utils/tracking';
import { Button } from '@matproof/ui/button';
import { Checkbox } from '@matproof/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@matproof/ui/form';
import type { Organization } from '@db';
import { Loader2 } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Balancer from 'react-wrap-balancer';
import { toast } from 'sonner';
import { usePostPaymentOnboarding } from '../hooks/usePostPaymentOnboarding';
import { CancelOnboardingButton } from './CancelOnboardingButton';
import { ConnectStep } from './ConnectStep';
import { FirstResults } from './FirstResults';

interface PostPaymentOnboardingProps {
  organization: Organization;
  initialData?: Record<string, any>;
  userEmail?: string;
  preferredProvider: IdentityProvider;
  hasOtherOrgs: boolean;
}

const LEGAL_TEXT = allSteps.find((s) => s.key === 'legalAcknowledgment')?.description ?? '';

export function PostPaymentOnboarding({
  organization,
  initialData = {},
  preferredProvider,
  hasOtherOrgs,
}: PostPaymentOnboardingProps) {
  const {
    phase,
    setPhase,
    stepIndex,
    step,
    form,
    savedAnswers,
    isOnboarding,
    isFinalizing,
    isLoading,
    onSubmit,
    handleBack,
    finishOnboarding,
    currentStepNumber,
    totalSteps,
  } = usePostPaymentOnboarding({
    organizationId: organization.id,
    organizationName: organization.name,
    initialData,
  });

  const searchParams = useSearchParams();
  const handledReturn = useRef(false);
  const [legalAccepted, setLegalAccepted] = useState(false);

  // Back from the OAuth provider: the callback appends ?success=true&provider=…
  // (or ?error=…) to the return URL built in ConnectStep (marker connect=1).
  useEffect(() => {
    if (handledReturn.current || searchParams.get('connect') !== '1') return;
    handledReturn.current = true;

    const provider = searchParams.get('provider') ?? undefined;
    if (searchParams.get('success') === 'true') {
      trackEvent('integration_connected', {
        event_category: 'onboarding',
        organization_id: organization.id,
        provider,
        source: 'onboarding',
      });
      setPhase('done');
    } else if (searchParams.get('error')) {
      const description = searchParams.get('error_description');
      toast.error(description ? `Connection failed: ${description}` : 'Connection failed. Please try again.');
      setPhase('connect');
    }

    const clean = new URL(window.location.href);
    clean.search = '';
    window.history.replaceState(null, '', clean.toString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const progress = isFinalizing ? 1 : (currentStepNumber - 1) / Math.max(1, totalSteps - 1);
    window.dispatchEvent(
      new CustomEvent('onboarding-step-change', {
        detail: { stepIndex: currentStepNumber - 1, totalSteps, progress },
      }),
    );
  }, [currentStepNumber, totalSteps, isFinalizing]);

  const currentValue = form.watch(step?.key);
  const isCurrentStepValid = Boolean(currentValue) && String(currentValue).trim().length > 0;

  if (isFinalizing) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <LogoSpinner />
      </div>
    );
  }

  const title =
    phase === 'questions'
      ? step?.question
      : phase === 'connect'
        ? 'Connect your first system'
        : 'Your first results';
  const subtitle =
    phase === 'questions'
      ? 'Two quick questions, then your first results.'
      : phase === 'connect'
        ? 'We check it right away and collect evidence for you.'
        : 'Your policies are prepared in the background. Add more company details later in Settings > Context.';

  return (
    <div className="flex flex-1 flex-col md:px-18 md:py-12 px-4 py-6">
      <AnimatedWrapper delay={300} animationKey="progress" className="mb-8 md:max-w-sm">
        <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden">
          <div
            className="h-full bg-primary transition-all duration-300"
            style={{ width: `${(currentStepNumber / totalSteps) * 100}%` }}
          />
        </div>
      </AnimatedWrapper>

      <div className="flex-1 flex flex-col">
        <div className="mb-8">
          <AnimatedWrapper delay={400} animationKey={`title-${phase}-${step?.key}`}>
            <h1 className="text-2xl md:text-4xl font-bold text-foreground mb-2">
              <Balancer>{title}</Balancer>
            </h1>
          </AnimatedWrapper>
          <AnimatedWrapper delay={500} animationKey={`subtitle-${phase}`}>
            <p className="text-md md:text-lg text-muted-foreground">
              <Balancer>{subtitle}</Balancer>
            </p>
          </AnimatedWrapper>
        </div>

        <div className="flex-1">
          {phase === 'questions' && !isLoading && step && (
            <AnimatedWrapper delay={600} animationKey={`form-${step.key}`}>
              <Form {...form} key={step.key}>
                <form
                  id="onboarding-form"
                  onSubmit={form.handleSubmit(onSubmit)}
                  className="w-full"
                  autoComplete="off"
                >
                  <FormField
                    name={step.key}
                    render={() => (
                      <FormItem>
                        <FormControl>
                          <OnboardingStepInput
                            currentStep={step}
                            form={form}
                            savedAnswers={savedAnswers}
                          />
                        </FormControl>
                        <div className="min-h-[20px]">
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />
                </form>
              </Form>
            </AnimatedWrapper>
          )}

          {phase === 'connect' && (
            <ConnectStep
              preferredProvider={preferredProvider}
              onConnected={() => setPhase('done')}
              onSkip={() => setPhase('done')}
            />
          )}

          {phase === 'done' && (
            <div className="flex flex-col gap-8">
              <FirstResults
                organizationId={organization.id}
                canStart={legalAccepted && !isOnboarding}
                onStart={(path) => finishOnboarding(path)}
              />
              <label className="flex items-start gap-3 text-xs text-muted-foreground">
                <Checkbox
                  checked={legalAccepted}
                  onCheckedChange={(checked) => setLegalAccepted(checked === true)}
                  className="mt-0.5"
                  data-testid="onboarding-legal-checkbox"
                />
                <span>{LEGAL_TEXT}</span>
              </label>
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between gap-2">
          <div>
            <CancelOnboardingButton organizationId={organization.id} hasOtherOrgs={hasOtherOrgs} />
          </div>
          <div className="flex items-center gap-2">
            {(phase !== 'questions' || stepIndex > 0) && (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={isOnboarding || isLoading}
              >
                Previous
              </Button>
            )}
            {phase === 'questions' && (
              <Button
                type="submit"
                form="onboarding-form"
                disabled={!isCurrentStepValid || isOnboarding || isLoading}
                data-testid="onboarding-next-button"
              >
                Continue
              </Button>
            )}
            {phase === 'done' && (
              <Button
                type="button"
                onClick={() => finishOnboarding()}
                disabled={!legalAccepted || isOnboarding}
                data-testid="onboarding-finish-button"
              >
                {isOnboarding && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Go to dashboard
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
