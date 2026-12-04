'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface GenerateDocButtonProps {
  aiSystemId: string;
  assessmentId: string;
  orgId: string;
  documentType: 'technical-doc';
  isGenerated: boolean;
  s3Key?: string | null;
}

export function GenerateDocButton({
  aiSystemId,
  assessmentId,
  orgId,
  documentType,
  isGenerated,
  s3Key,
}: GenerateDocButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems');

  const handleGenerate = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/generate-${documentType}`,
        {
          method: 'POST',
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
        setError(data.message || 'Failed to generate document');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  if (isGenerated) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 text-sm text-primary">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span>{t('documents.generated')}</span>
        </div>
        {s3Key && (
          <span className="text-xs text-muted-foreground">
            {s3Key}
          </span>
        )}
      </div>
    );
  }

  return (
    <div>
      <button
        onClick={handleGenerate}
        disabled={isLoading}
        className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
      >
        {isLoading ? t('documents.generating') : t('documents.generate')}
      </button>
      {error && (
        <p className="mt-2 text-xs text-destructive">{error}</p>
      )}
    </div>
  );
}
