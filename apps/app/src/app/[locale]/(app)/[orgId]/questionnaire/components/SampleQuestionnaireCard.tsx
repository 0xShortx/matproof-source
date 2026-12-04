'use client';

import { useRouter } from '@/i18n/navigation';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { ListChecks, Loader2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { createSampleQuestionnaireAction } from '../actions/create-sample-questionnaire';
import { SAMPLE_QUESTIONNAIRE_QUESTIONS } from '../lib/sample-questionnaire';

/** "Try a sample questionnaire": no file, opens the normal detail page. */
export function SampleQuestionnaireCard({ organizationId }: { organizationId: string }) {
  const t = useTranslations('questionnaire');
  const router = useRouter();

  const { execute, isExecuting } = useAction(createSampleQuestionnaireAction, {
    onSuccess: ({ data }) => {
      if (data?.success) {
        toast.success(t('sampleCreated'));
        // autofill=1: the detail page starts "Auto Fill All" once on first open.
        router.push(`/${organizationId}/questionnaire/${data.questionnaireId}?autofill=1`);
      } else {
        toast.error(data?.error ?? t('sampleFailed'));
      }
    },
    onError: () => {
      toast.error(t('sampleFailed'));
    },
  });

  return (
    <Card data-testid="questionnaire-sample-card">
      <CardContent className="flex flex-col gap-4 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <ListChecks className="h-5 w-5 text-primary" />
          </div>
          <div className="space-y-1">
            <h3 className="font-semibold text-foreground">{t('sampleTitle')}</h3>
            <p className="text-sm text-muted-foreground">
              {t('sampleDescription', { count: SAMPLE_QUESTIONNAIRE_QUESTIONS.length })}
            </p>
          </div>
        </div>
        <Button variant="outline" onClick={() => execute({})} disabled={isExecuting}>
          {isExecuting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {t('sampleCta')}
        </Button>
      </CardContent>
    </Card>
  );
}
