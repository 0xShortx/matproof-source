'use client';

import {
  OnboardingStepInput,
  type OnboardingFormFields,
} from '@/app/[locale]/(app)/setup/components/OnboardingStepInput';
import { PROFILE_STEP_KEYS, companyDetailsSchema, profileSteps } from '@/app/[locale]/(app)/setup/lib/constants';
import type { Step } from '@/app/[locale]/(app)/setup/lib/types';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Form, FormControl, FormField, FormItem, FormMessage } from '@matproof/ui/form';
import { Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { saveProfileAnswer } from '../actions/save-profile-answer';

const OBJECT_KEYS = new Set(['cSuite', 'reportSignatory']);
const SINGLE_SELECT_KEYS = new Set(['industry', 'workLocation', 'policyLanguage']);

/** Same normalisation as onboarding: multi-select pills + "Other" -> "a,b,c". */
function toAnswer(step: Step, data: OnboardingFormFields): string {
  const raw = (data as Record<string, unknown>)[step.key];
  if (OBJECT_KEYS.has(step.key)) return JSON.stringify(raw);
  if (!step.options || SINGLE_SELECT_KEYS.has(step.key)) return String(raw ?? '');
  const values = String(raw ?? '')
    .split(',')
    .filter(Boolean);
  const other = (data as Record<string, unknown>)[`${step.key}Other`];
  if (typeof other === 'string' && other.trim()) values.push(other.trim());
  return values.filter((v, i, arr) => arr.indexOf(v) === i).join(',');
}

interface CompleteProfileCardProps {
  organizationId: string;
  /** Context questions that already have an answer. */
  answeredQuestions: string[];
}

/**
 * "Complete your profile": the onboarding questions self-serve onboarding no
 * longer asks, one at a time, reusing the onboarding inputs. Answers improve
 * the AI-generated policies, risks and vendor list.
 */
export function CompleteProfileCard({ organizationId, answeredQuestions }: CompleteProfileCardProps) {
  const router = useRouter();
  const open = useMemo(
    () => profileSteps.filter((step) => !answeredQuestions.includes(step.question)),
    [answeredQuestions],
  );
  const [index, setIndex] = useState(0);
  const step = open.length > 0 ? open[index % open.length] : undefined;

  const form = useForm<OnboardingFormFields>({
    resolver: step
      ? zodResolver(z.object({ [step.key]: companyDetailsSchema.shape[step.key] }))
      : undefined,
    mode: 'onSubmit',
  });

  const save = useAction(saveProfileAnswer, {
    onSuccess: ({ data }) => {
      if (!data?.success) {
        toast.error('Could not save your answer');
        return;
      }
      toast.success('Saved');
      form.reset({});
      router.refresh();
    },
    onError: () => toast.error('Could not save your answer'),
  });

  if (!step) return null;

  const onSubmit = (data: OnboardingFormFields) => {
    const customVendors = step.key === 'software' ? form.getValues('customVendors') : undefined;
    save.execute({
      organizationId,
      key: step.key as (typeof PROFILE_STEP_KEYS)[number],
      answer: toAnswer(step, data),
      customVendors: Array.isArray(customVendors) && customVendors.length > 0 ? customVendors : undefined,
    });
  };

  const isComplex = OBJECT_KEYS.has(step.key);

  return (
    <Card className="mb-6" data-testid="complete-profile-card">
      <CardHeader>
        <CardTitle>Complete your profile</CardTitle>
        <CardDescription>
          {open.length} question{open.length === 1 ? '' : 's'} left. Your answers make the
          generated policies, risks and vendor list fit your company.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <p className="font-medium">{step.question}</p>
        <Form {...form} key={step.key}>
          <form id="complete-profile-form" onSubmit={form.handleSubmit(onSubmit)} autoComplete="off">
            {isComplex ? (
              <OnboardingStepInput currentStep={step} form={form} savedAnswers={{}} />
            ) : (
              <FormField
                name={step.key}
                render={() => (
                  <FormItem>
                    <FormControl>
                      <OnboardingStepInput currentStep={step} form={form} savedAnswers={{}} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
          </form>
        </Form>
        <div className="flex justify-end gap-2">
          {open.length > 1 && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                form.reset({});
                setIndex((i) => (i + 1) % open.length);
              }}
            >
              Skip
            </Button>
          )}
          <Button type="submit" form="complete-profile-form" disabled={save.isExecuting}>
            {save.isExecuting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
