'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface CeMarkingToggleProps {
  aiSystemId: string;
  assessmentId: string;
  orgId: string;
  ceMarkingApplied: boolean;
  ceMarkingAppliedAt?: string | null;
  assessmentPassed: boolean;
  declarationGenerated: boolean;
}

export function CeMarkingToggle({
  aiSystemId,
  assessmentId,
  orgId,
  ceMarkingApplied,
  ceMarkingAppliedAt,
  assessmentPassed,
  declarationGenerated,
}: CeMarkingToggleProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems');

  const canApply = assessmentPassed && declarationGenerated && !ceMarkingApplied;

  const handleApply = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/ce-marking`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
        },
      );

      if (res.ok) {
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.message || 'Failed to apply CE marking');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const getTooltip = (): string | null => {
    if (ceMarkingApplied) return null;
    if (!assessmentPassed) return t('documents.ceRequiresAssessment');
    if (!declarationGenerated) return t('documents.ceRequiresDeclaration');
    return null;
  };

  const tooltip = getTooltip();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="text-sm font-semibold">{t('documents.ceMarking')}</h4>
          <p className="text-xs text-muted-foreground">
            {t('documents.ceMarkingDescription')}
          </p>
        </div>

        {ceMarkingApplied ? (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              CE
            </span>
          </div>
        ) : (
          <div className="relative group">
            <button
              onClick={handleApply}
              disabled={!canApply || isLoading}
              className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isLoading ? t('documents.applying') : t('documents.applyCeMarking')}
            </button>
            {tooltip && (
              <div className="absolute bottom-full right-0 mb-2 hidden w-56 rounded-md bg-popover p-2 text-xs text-popover-foreground shadow-md group-hover:block">
                {tooltip}
              </div>
            )}
          </div>
        )}
      </div>

      {ceMarkingAppliedAt && (
        <p className="text-xs text-muted-foreground">
          {t('documents.ceAppliedOn')} {new Date(ceMarkingAppliedAt).toLocaleDateString()}
        </p>
      )}

      {error && (
        <p className="text-xs text-destructive">{error}</p>
      )}

      {!ceMarkingApplied && (
        <div className="flex gap-4 text-xs">
          <div className={`flex items-center gap-1.5 ${assessmentPassed ? 'text-primary' : 'text-muted-foreground'}`}>
            {assessmentPassed ? (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            <span>{t('documents.assessmentPassed')}</span>
          </div>
          <div className={`flex items-center gap-1.5 ${declarationGenerated ? 'text-primary' : 'text-muted-foreground'}`}>
            {declarationGenerated ? (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            ) : (
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
            <span>{t('documents.declarationCreated')}</span>
          </div>
        </div>
      )}
    </div>
  );
}
