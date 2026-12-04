'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import useSWR from 'swr';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
} from '@matproof/ui';

/**
 * Fires `annex-iv-generator` and polls /run-status until the task lands.
 * Direct port of the FRIA DraftScaffoldButton, swapped to the
 * annex-iv endpoints. Same `RunStatus` shape on the wire so the SWR
 * polling logic is identical.
 */

interface Props {
  orgId: string;
  aiSystemId: string;
  regenerate?: boolean;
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

export function AnnexIvGenerateButton({
  orgId,
  aiSystemId,
  regenerate,
  initialRunId,
}: Props) {
  const [hasActiveRun, setHasActiveRun] = useState<boolean>(!!initialRunId);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations('aiSystems.annexIv.actions');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const { data: status, mutate } = useSWR<RunStatus>(
    hasActiveRun
      ? [`${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/run-status`, orgId]
      : null,
    fetcher,
    {
      refreshInterval: (data) => (data?.isGenerating ?? true ? 3000 : 0),
      onSuccess: (data) => {
        if (data.isCompleted) {
          setHasActiveRun(false);
          if (data.isSuccess) {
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

  const isGenerating = hasActiveRun && (status?.isGenerating ?? true);

  const startGeneration = async () => {
    setError(null);
    setHasActiveRun(true);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/annex-iv/generate-draft`,
        {
          method: 'POST',
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      );
      if (!res.ok && res.status !== 202) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      void mutate();
      // Re-render the page so server-driven parts (the status pill, the stored
      // triggerRunId the button seeds from) reflect the run immediately —
      // without this the user had to refresh to see generation had started.
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('failedToStartDraft'));
      setHasActiveRun(false);
    }
  };

  const handleClick = () => {
    if (regenerate) {
      setConfirmOpen(true);
      return;
    }
    void startGeneration();
  };

  useEffect(() => {
    if (initialRunId && !hasActiveRun) {
      setHasActiveRun(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRunId]);

  return (
    <div className="inline-flex flex-col items-end">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleClick}
        loading={isGenerating}
        disabled={isGenerating}
      >
        {isGenerating
          ? t('generatingDraft')
          : regenerate
            ? t('regenerateDraft')
            : t('generateDraft')}
      </Button>
      {error && (
        <p
          role="alert"
          aria-live="polite"
          className="mt-1 text-xs text-destructive"
        >
          {t('generationFailed')}: {error}
        </p>
      )}

      <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t('regenerateConfirm.title')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {t('regenerateConfirm.description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('regenerateConfirm.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => void startGeneration()}>
              {t('regenerateConfirm.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
