'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import useSWR from 'swr';

interface ConformityChecklistStatusBadgeProps {
  orgId: string;
  aiSystemId: string;
  // The persisted triggerRunId from the AiConformityAssessment row, so
  // polling resumes automatically after a page reload. Null when no
  // background generation is in-flight.
  initialRunId?: string | null;
}

interface RunStatus {
  isGenerating: boolean;
  isCompleted: boolean;
  isSuccess: boolean;
  runId: string | null;
  startedAt: string | null;
  error: string | null;
}

const fetcher = ([url, orgId]: [string, string]): Promise<RunStatus> =>
  fetch(url, {
    headers: { 'X-Organization-Id': orgId },
    credentials: 'include',
  }).then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  });

export function ConformityChecklistStatusBadge({
  orgId,
  aiSystemId,
  initialRunId,
}: ConformityChecklistStatusBadgeProps) {
  const [hasActiveRun, setHasActiveRun] = useState<boolean>(!!initialRunId);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems.conformityChecklist');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const { data: status } = useSWR<RunStatus>(
    hasActiveRun
      ? [
          `${apiBase}/v1/ai-systems/${aiSystemId}/conformity-checklist/run-status`,
          orgId,
        ]
      : null,
    fetcher,
    {
      refreshInterval: (data) => (data?.isGenerating ?? true ? 3000 : 0),
      onSuccess: (data) => {
        if (data.isCompleted) {
          setHasActiveRun(false);
          if (data.isSuccess) {
            // New checklist landed — re-fetch the page's RSC payload
            // so the conformity assessment section renders with steps.
            router.refresh();
          } else if (data.error) {
            setError(data.error);
          }
        }
      },
      onError: () => {
        setHasActiveRun(false);
      },
    },
  );

  // Keep local active flag in sync if the parent re-renders with a
  // fresh triggerRunId (rare; happens after a server-side
  // router.refresh during generation).
  useEffect(() => {
    if (initialRunId && !hasActiveRun) {
      setHasActiveRun(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRunId]);

  const isGenerating = hasActiveRun && (status?.isGenerating ?? true);

  if (!isGenerating && !error) {
    // No in-flight run + no recent failure → render nothing. The
    // checklist itself is rendered elsewhere; this badge is purely
    // a status indicator.
    return null;
  }

  return (
    <div className="inline-flex flex-col items-start" aria-live="polite">
      {isGenerating && (
        <span className="inline-flex items-center rounded-md border bg-muted/30 px-3 py-1.5 text-sm font-medium text-muted-foreground">
          <span
            aria-hidden="true"
            className="mr-2 inline-block h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          {t('generating')}
        </span>
      )}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {t('generationFailed')}: {error}
        </p>
      )}
    </div>
  );
}
