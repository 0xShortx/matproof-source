'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui';

/**
 * Wraps a FRIA section in a view/edit toggle. Each section provides a
 * `renderView` for the read-only state and a `renderForm` for the form,
 * plus a `getPayload` that returns the PATCH body when Save is clicked.
 *
 * Save → PATCH /v1/fria/:id with just this section's field(s) → on success
 * close the form + router.refresh(). On error, surface inline.
 *
 * The Edit button is hidden when `locked` is true (FRIA is approved or
 * archived) — matches the server-side BadRequest guard in fria.service.ts.
 */

interface SectionEditorProps<S> {
  title: string;
  article: string;
  orgId: string;
  friaId: string;
  locked: boolean;
  initial: S;
  empty: boolean;
  emptyText: string;
  renderView: (state: S) => React.ReactNode;
  renderForm: (state: S, set: (next: S) => void) => React.ReactNode;
  getPayload: (state: S) => Record<string, unknown>;
}

export function SectionEditor<S>({
  title,
  article,
  orgId,
  friaId,
  locked,
  initial,
  empty,
  emptyText,
  renderView,
  renderForm,
  getPayload,
}: SectionEditorProps<S>) {
  const [isEditing, setIsEditing] = useState(false);
  const [state, setState] = useState<S>(initial);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const t = useTranslations('aiSystems.fria.editing');

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const save = async () => {
    setIsSaving(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/fria/${friaId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-Id': orgId,
        },
        body: JSON.stringify(getPayload(state)),
        credentials: 'include',
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      setIsEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const cancel = () => {
    setState(initial);
    setError(null);
    setIsEditing(false);
  };

  return (
    <section className="rounded-lg border p-6">
      <div className="mb-4 flex items-baseline justify-between gap-4">
        <h3 className="text-base font-semibold">{title}</h3>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">{article}</span>
          {!isEditing && !locked && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              {t('edit')}
            </Button>
          )}
        </div>
      </div>

      {isEditing ? (
        <div className="space-y-4">
          {renderForm(state, setState)}
          {error && (
            <p
              role="alert"
              aria-live="polite"
              className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={cancel}
              disabled={isSaving}
            >
              {t('cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              size="sm"
              onClick={save}
              loading={isSaving}
              disabled={isSaving}
            >
              {isSaving ? t('saving') : t('save')}
            </Button>
          </div>
        </div>
      ) : empty ? (
        <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
          {emptyText}
        </p>
      ) : (
        renderView(initial)
      )}
    </section>
  );
}
