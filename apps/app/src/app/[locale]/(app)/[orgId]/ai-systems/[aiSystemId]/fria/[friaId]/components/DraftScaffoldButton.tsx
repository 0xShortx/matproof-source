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

interface DraftScaffoldButtonProps {
  orgId: string;
  friaId: string;
  regenerate?: boolean;
  // If the parent renders with a non-null triggerRunId (e.g. user reloaded
  // the page while a draft was generating), pre-arm polling so the badge
  // resumes without a button click.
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

export function DraftScaffoldButton({
  orgId,
  friaId,
  regenerate,
  initialRunId,
}: DraftScaffoldButtonProps) {
  const [hasActiveRun, setHasActiveRun] = useState<boolean>(!!initialRunId);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations('aiSystems.fria.actions');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  // Poll /run-status while a run is active. SWR's conditional fetch (key
  // = null when inactive) means we don't hit the API on cold renders.
  const { data: status, mutate } = useSWR<RunStatus>(
    hasActiveRun
      ? [`${apiBase}/v1/fria/${friaId}/run-status`, orgId]
      : null,
    fetcher,
    {
      refreshInterval: (data) => (data?.isGenerating ?? true ? 3000 : 0),
      onSuccess: (data) => {
        if (data.isCompleted) {
          setHasActiveRun(false);
          if (data.isSuccess) {
            // New section content has landed — re-fetch the page's RSC
            // payload so the Art. 27(1) sections render filled in.
            router.refresh();
          } else if (data.error) {
            setError(data.error);
          }
        }
      },
      onError: () => {
        // Stop polling on a fetch error so we don't spin forever; let the
        // user retry via the button.
        setHasActiveRun(false);
      },
    },
  );

  // `Generating...` is true if either we know a run is in-flight, or
  // we've armed polling but haven't received the first response yet.
  const isGenerating = hasActiveRun && (status?.isGenerating ?? true);

  const startGeneration = async () => {
    setError(null);
    setHasActiveRun(true);
    try {
      const res = await fetch(
        `${apiBase}/v1/fria/${friaId}/generate-draft`,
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
      // Force an immediate /run-status fetch instead of waiting up to 3s
      // for the next SWR interval — gives the user instant feedback that
      // the badge is live.
      void mutate();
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

  // If the parent prop changes mid-render (rare — e.g. server re-fetch
  // brings back a fresh triggerRunId), keep our local active flag in
  // sync. Without this the badge wouldn't resume on hydration after a
  // server-side router.refresh() during generation.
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

      {/* Regenerate confirmation. Native window.confirm() couldn't be
          translated and didn't match the rest of the app's dialog style. */}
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
