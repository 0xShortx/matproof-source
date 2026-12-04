'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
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

type Status = 'draft' | 'in_review' | 'approved' | 'needs_update' | 'archived';

interface StatusActionsProps {
  orgId: string;
  friaId: string;
  status: Status;
}

export function StatusActions({ orgId, friaId, status }: StatusActionsProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const router = useRouter();
  const t = useTranslations('aiSystems.fria.actions');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const transition = async (
    path: 'submit-for-review' | 'approve' | 'mark-needs-update',
    actionKey: string,
  ) => {
    setBusy(actionKey);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/fria/${friaId}/${path}`, {
        method: 'POST',
        headers: { 'X-Organization-Id': orgId },
        credentials: 'include',
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('statusChangeFailed'));
    } finally {
      setBusy(null);
    }
  };

  const archive = async () => {
    setBusy('archive');
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/fria/${friaId}`, {
        method: 'DELETE',
        headers: { 'X-Organization-Id': orgId },
        credentials: 'include',
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('archiveFailed'));
    } finally {
      setBusy(null);
    }
  };

  const buttons: React.ReactNode[] = [];

  if (status === 'draft' || status === 'needs_update') {
    buttons.push(
      <Button
        key="submit"
        type="button"
        variant="outline"
        size="sm"
        onClick={() => transition('submit-for-review', 'submit')}
        loading={busy === 'submit'}
        disabled={!!busy}
      >
        {t('submitForReview')}
      </Button>,
    );
  }
  if (status === 'in_review') {
    buttons.push(
      <Button
        key="approve"
        type="button"
        variant="default"
        size="sm"
        onClick={() => transition('approve', 'approve')}
        loading={busy === 'approve'}
        disabled={!!busy}
      >
        {t('approve')}
      </Button>,
      <Button
        key="needs_update"
        type="button"
        variant="outline"
        size="sm"
        onClick={() => transition('mark-needs-update', 'needs_update')}
        loading={busy === 'needs_update'}
        disabled={!!busy}
      >
        {t('markNeedsUpdate')}
      </Button>,
    );
  }
  if (status === 'approved') {
    buttons.push(
      <Button
        key="needs_update"
        type="button"
        variant="outline"
        size="sm"
        onClick={() => transition('mark-needs-update', 'needs_update')}
        loading={busy === 'needs_update'}
        disabled={!!busy}
      >
        {t('markNeedsUpdate')}
      </Button>,
    );
  }
  if (status !== 'archived') {
    buttons.push(
      <Button
        key="archive"
        type="button"
        variant="destructive"
        size="sm"
        onClick={() => setArchiveOpen(true)}
        loading={busy === 'archive'}
        disabled={!!busy}
      >
        {t('archive')}
      </Button>,
    );
  }

  if (buttons.length === 0) return null;

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex flex-wrap items-center gap-2">{buttons}</div>
      {error && (
        <p
          role="alert"
          aria-live="polite"
          className="text-xs text-destructive"
        >
          {error}
        </p>
      )}

      <AlertDialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('archiveConfirm.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('archiveConfirm.description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>
              {t('archiveConfirm.cancel')}
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => void archive()}>
              {t('archiveConfirm.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
