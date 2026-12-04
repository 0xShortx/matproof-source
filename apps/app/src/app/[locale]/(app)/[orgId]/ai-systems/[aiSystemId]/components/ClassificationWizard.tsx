'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface ClassificationWizardProps {
  aiSystemId: string;
  orgId: string;
}

type Step = 'prohibited' | 'safety' | 'annexIii' | 'annexCategory' | 'interaction' | 'content' | 'result';

export function ClassificationWizard({ aiSystemId, orgId }: ClassificationWizardProps) {
  const [step, setStep] = useState<Step>('prohibited');
  const [answers, setAnswers] = useState({
    isProhibited: false,
    isSafetyComponent: false,
    isAnnexIii: false,
    annexIiiCategory: '' as string,
    interactsWithPersons: false,
    generatesContent: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const router = useRouter();
  const t = useTranslations('aiSystems.classification');

  const handleAnswer = (key: string, value: boolean | string) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));

    // Navigate based on decision tree
    if (key === 'isProhibited' && value === true) {
      setStep('result');
    } else if (key === 'isProhibited') {
      setStep('safety');
    } else if (key === 'isSafetyComponent' && value === true) {
      setStep('result');
    } else if (key === 'isSafetyComponent') {
      setStep('annexIii');
    } else if (key === 'isAnnexIii' && value === true) {
      setStep('annexCategory');
    } else if (key === 'isAnnexIii') {
      setStep('interaction');
    } else if (key === 'annexIiiCategory') {
      setStep('result');
    } else if (key === 'interactsWithPersons' && value === true) {
      setStep('result');
    } else if (key === 'interactsWithPersons') {
      setStep('content');
    } else if (key === 'generatesContent') {
      setStep('result');
    }
  };

  const getResultCategory = () => {
    if (answers.isProhibited) return 'prohibited';
    if (answers.isSafetyComponent || answers.isAnnexIii) return 'high_risk';
    if (answers.interactsWithPersons || answers.generatesContent) return 'limited_risk';
    return 'minimal_risk';
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/classify`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({
            ...answers,
            annexIiiCategory: answers.annexIiiCategory || undefined,
          }),
          credentials: 'include',
        },
      );

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error('Failed to classify AI system:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const annexCategories = [
    { value: 'biometric', label: t('categories.biometric') },
    { value: 'critical_infrastructure', label: t('categories.criticalInfrastructure') },
    { value: 'education_vocational', label: t('categories.educationVocational') },
    { value: 'employment_workers', label: t('categories.employmentWorkers') },
    { value: 'essential_services', label: t('categories.essentialServices') },
    { value: 'law_enforcement', label: t('categories.lawEnforcement') },
    { value: 'migration_asylum', label: t('categories.migrationAsylum') },
    { value: 'justice_democracy', label: t('categories.justiceDemocracy') },
  ];

  return (
    <div className="space-y-4">
      {/* Progress indicator */}
      <div className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
        <span>{t('stepByStep')}</span>
      </div>

      {step === 'prohibited' && (
        <QuestionCard
          question={t('questions.prohibited')}
          description={t('questions.prohibitedDesc')}
          onYes={() => handleAnswer('isProhibited', true)}
          onNo={() => handleAnswer('isProhibited', false)}
        />
      )}

      {step === 'safety' && (
        <QuestionCard
          question={t('questions.safetyComponent')}
          description={t('questions.safetyComponentDesc')}
          onYes={() => handleAnswer('isSafetyComponent', true)}
          onNo={() => handleAnswer('isSafetyComponent', false)}
        />
      )}

      {step === 'annexIii' && (
        <QuestionCard
          question={t('questions.annexIii')}
          description={t('questions.annexIiiDesc')}
          onYes={() => handleAnswer('isAnnexIii', true)}
          onNo={() => handleAnswer('isAnnexIii', false)}
        />
      )}

      {step === 'annexCategory' && (
        <div className="rounded-lg bg-muted/50 p-4">
          <p className="mb-3 font-medium">{t('questions.selectCategory')}</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {annexCategories.map((cat) => (
              <button
                key={cat.value}
                onClick={() => handleAnswer('annexIiiCategory', cat.value)}
                className="rounded-md border bg-background px-3 py-2 text-left text-sm hover:bg-muted"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'interaction' && (
        <QuestionCard
          question={t('questions.interacts')}
          description={t('questions.interactsDesc')}
          onYes={() => handleAnswer('interactsWithPersons', true)}
          onNo={() => handleAnswer('interactsWithPersons', false)}
        />
      )}

      {step === 'content' && (
        <QuestionCard
          question={t('questions.generatesContent')}
          description={t('questions.generatesContentDesc')}
          onYes={() => handleAnswer('generatesContent', true)}
          onNo={() => handleAnswer('generatesContent', false)}
        />
      )}

      {step === 'result' && (
        <div className="rounded-lg border-2 border-primary/20 bg-primary/5 p-6">
          <h4 className="mb-2 font-semibold">{t('result')}</h4>
          <p className="mb-4 text-sm">
            {t('resultDescription', { category: getResultCategory().replace(/_/g, ' ') })}
          </p>
          <div className="flex gap-3">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
            >
              {isSubmitting ? t('saving') : t('confirmClassification')}
            </button>
            <button
              onClick={() => {
                setStep('prohibited');
                setAnswers({
                  isProhibited: false,
                  isSafetyComponent: false,
                  isAnnexIii: false,
                  annexIiiCategory: '',
                  interactsWithPersons: false,
                  generatesContent: false,
                });
              }}
              className="rounded-lg border px-4 py-2 text-sm font-medium hover:bg-muted"
            >
              {t('startOver')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function QuestionCard({
  question,
  description,
  onYes,
  onNo,
}: {
  question: string;
  description: string;
  onYes: () => void;
  onNo: () => void;
}) {
  return (
    <div className="rounded-lg bg-muted/50 p-4">
      <p className="mb-1 font-medium">{question}</p>
      <p className="mb-4 text-sm text-muted-foreground">{description}</p>
      <div className="flex gap-3">
        <button
          onClick={onYes}
          className="rounded-md border bg-background px-6 py-1.5 text-sm font-medium hover:bg-muted"
        >
          Yes
        </button>
        <button
          onClick={onNo}
          className="rounded-md border bg-background px-6 py-1.5 text-sm font-medium hover:bg-muted"
        >
          No
        </button>
      </div>
    </div>
  );
}
