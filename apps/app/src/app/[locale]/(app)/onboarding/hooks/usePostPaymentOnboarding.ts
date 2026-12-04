'use client';

import type { OnboardingFormFields } from '@/app/[locale]/(app)/setup/components/OnboardingStepInput';
import { useLocalStorage } from '@/app/[locale]/(app)/setup/hooks/useLocalStorage';
import {
  LOCALE_TO_POLICY_LANGUAGE,
  companyDetailsSchema,
  onboardingQuestionSteps,
} from '@/app/[locale]/(app)/setup/lib/constants';
import type { CompanyDetails } from '@/app/[locale]/(app)/setup/lib/types';
import { trackEvent, trackOnboardingEvent } from '@/utils/tracking';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocale } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { completeOnboarding } from '../actions/complete-onboarding';

/**
 * Self-serve onboarding: two short questions, then CONNECT, then DONE.
 *
 *   questions -> auditDeadline, budgetBand
 *   connect   -> connect the identity provider (OAuth leaves the page and comes back)
 *   done      -> first check results + finish (runs complete-onboarding)
 *
 * The phase and the answers live in localStorage so the OAuth round trip
 * lands the user back where they were.
 */
export type OnboardingPhase = 'questions' | 'connect' | 'done';

interface UsePostPaymentOnboardingProps {
  organizationId: string;
  organizationName: string;
  initialData?: Record<string, any>;
}

export function usePostPaymentOnboarding({
  organizationId,
  organizationName,
  initialData = {},
}: UsePostPaymentOnboardingProps) {
  const locale = useLocale();
  const questionSteps = onboardingQuestionSteps;

  const storageKey = `onboarding-progress-${organizationId}`;
  const stepStorageKey = `onboarding-step-${organizationId}`;
  const phaseStorageKey = `onboarding-phase-${organizationId}`;

  const [savedAnswers, setSavedAnswers] = useLocalStorage<Partial<CompanyDetails>>(storageKey, {
    ...initialData,
    organizationName,
  });
  const [savedStepIndex, setSavedStepIndex] = useLocalStorage<number>(stepStorageKey, 0);
  const [phase, setPhaseState] = useLocalStorage<OnboardingPhase>(phaseStorageKey, 'questions');

  const [isLoading, setIsLoading] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [isOnboarding, setIsOnboarding] = useState(false);
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    const initialStep =
      savedStepIndex >= 0 && savedStepIndex < questionSteps.length ? savedStepIndex : 0;
    setStepIndex(initialStep);
    setIsLoading(false);
  }, [savedStepIndex, questionSteps.length]);

  const step = questionSteps[stepIndex] ?? questionSteps[0]!;
  const stepSchema = z.object({
    [step.key]: companyDetailsSchema.shape[step.key],
  });

  const form = useForm<OnboardingFormFields>({
    resolver: zodResolver(stepSchema),
    mode: 'onSubmit',
    defaultValues: {
      [step.key]: savedAnswers[step.key] || '',
    },
  });

  useEffect(() => {
    form.reset({ [step.key]: savedAnswers[step.key] || '' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.key]);

  useEffect(() => {
    trackEvent('onboarding_started', {
      event_category: 'onboarding',
      organization_id: organizationId,
      phase: 'post_payment',
    });
  }, [organizationId]);

  const setPhase = (next: OnboardingPhase) => {
    setPhaseState(next);
  };

  /** Where to land after finishing (a first-results card), else the dashboard. */
  const nextPathRef = useRef<string | null>(null);

  const completeOnboardingAction = useAction(completeOnboarding, {
    onSuccess: async ({ data }) => {
      if (data?.success && data?.redirectUrl) {
        setIsFinalizing(true);

        localStorage.removeItem(storageKey);
        localStorage.removeItem(stepStorageKey);
        localStorage.removeItem(phaseStorageKey);

        trackEvent('onboarding_completed', {
          event_category: 'onboarding',
          organization_id: organizationId,
          flow_type: 'self_serve',
        });
        trackEvent('onboarding_done', {
          event_category: 'onboarding',
          organization_id: organizationId,
          audit_deadline: savedAnswers.auditDeadline,
          budget_band: savedAnswers.budgetBand,
        });

        // Hard navigate so the updated active-org cookie applies immediately.
        window.location.assign(nextPathRef.current ?? data.redirectUrl);
      } else {
        toast.error('Failed to complete onboarding');
        setIsFinalizing(false);
        setIsOnboarding(false);
      }
    },
    onError: () => {
      toast.error('Failed to complete onboarding');
      setIsFinalizing(false);
      setIsOnboarding(false);
    },
    onExecute: () => {
      setIsOnboarding(true);
    },
  });

  /**
   * Finish onboarding. Only the two short answers are required; every profile
   * answer that an older in-flight session already saved is passed along, the
   * rest stays empty until "Complete your profile".
   */
  const finishOnboarding = (nextPath?: string) => {
    // Only in-app paths of this org, never an external URL.
    nextPathRef.current =
      nextPath && nextPath.startsWith(`/${organizationId}/`) ? nextPath : null;
    const a = savedAnswers;
    completeOnboardingAction.execute({
      organizationId,
      auditDeadline: a.auditDeadline || undefined,
      budgetBand: a.budgetBand || undefined,
      describe: a.describe || undefined,
      industry: a.industry || undefined,
      cSuite: a.cSuite && a.cSuite.length > 0 ? a.cSuite : undefined,
      reportSignatory: a.reportSignatory?.fullName ? a.reportSignatory : undefined,
      devices: a.devices || undefined,
      authentication: a.authentication || undefined,
      software: a.software || undefined,
      customVendors: a.customVendors && a.customVendors.length > 0 ? a.customVendors : undefined,
      workLocation: a.workLocation || undefined,
      infrastructure: a.infrastructure || undefined,
      dataTypes: a.dataTypes || undefined,
      geo: a.geo || undefined,
      policyLanguage: a.policyLanguage || LOCALE_TO_POLICY_LANGUAGE[locale] || 'English',
    });
  };

  const onSubmit = (data: OnboardingFormFields) => {
    const newAnswers = {
      ...savedAnswers,
      ...data,
      organizationName,
    } as Partial<CompanyDetails>;
    setSavedAnswers(newAnswers);

    trackOnboardingEvent(step.key, stepIndex + 1, {
      step_value: data[step.key],
      phase: 'post_payment',
    });

    if (stepIndex < questionSteps.length - 1) {
      const next = stepIndex + 1;
      setStepIndex(next);
      setSavedStepIndex(next);
    } else {
      setPhase('connect');
    }
  };

  const handleBack = () => {
    if (phase === 'connect') {
      setPhase('questions');
      return;
    }
    if (phase === 'done') {
      setPhase('connect');
      return;
    }
    if (stepIndex > 0) {
      const currentValues = form.getValues();
      if (currentValues[step.key]) {
        setSavedAnswers({ ...savedAnswers, organizationName, [step.key]: currentValues[step.key] });
      }
      form.clearErrors();
      const prev = stepIndex - 1;
      setStepIndex(prev);
      setSavedStepIndex(prev);
    }
  };

  const totalSteps = questionSteps.length + 2; // questions + connect + done
  const currentStepNumber =
    phase === 'questions' ? stepIndex + 1 : phase === 'connect' ? questionSteps.length + 1 : totalSteps;

  return {
    phase,
    setPhase,
    stepIndex,
    steps: questionSteps,
    step,
    form,
    savedAnswers,
    isOnboarding,
    isFinalizing,
    isLoading,
    onSubmit,
    handleBack,
    finishOnboarding,
    isLastQuestion: stepIndex === questionSteps.length - 1,
    currentStepNumber,
    totalSteps,
  };
}
