'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface CreateFriaButtonProps {
  aiSystemId: string;
  orgId: string;
}

type Reason = 'first_use' | 'substantial_modification' | 'periodic_review';

export function CreateFriaButton({ aiSystemId, orgId }: CreateFriaButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason>('first_use');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems.fria');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const handleCreate = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/fria`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-Id': orgId,
        },
        body: JSON.stringify({
          aiSystemId,
          reasonForAssessment: reason,
        }),
        credentials: 'include',
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }

      const created = (await res.json()) as { id: string };
      setOpen(false);
      router.push(`/${orgId}/ai-systems/${aiSystemId}/fria/${created.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create FRIA');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t('create')}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !isSubmitting && setOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-lg border bg-background p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">{t('createDialog.title')}</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('createDialog.description')}
            </p>

            <div className="mt-6 space-y-2">
              <label
                htmlFor="fria-reason"
                className="block text-sm font-medium"
              >
                {t('createDialog.reasonLabel')}
              </label>
              <select
                id="fria-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value as Reason)}
                disabled={isSubmitting}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="first_use">{t('reason.first_use')}</option>
                <option value="substantial_modification">
                  {t('reason.substantial_modification')}
                </option>
                <option value="periodic_review">
                  {t('reason.periodic_review')}
                </option>
              </select>
            </div>

            {error && (
              <p className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={isSubmitting}
                className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
              >
                {t('createDialog.cancel')}
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={isSubmitting}
                className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                {isSubmitting ? t('creating') : t('createDialog.confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
