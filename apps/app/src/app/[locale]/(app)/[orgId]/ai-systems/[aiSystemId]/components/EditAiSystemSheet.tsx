'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

/**
 * Edit the compliance-relevant fields of an AI system.
 *
 * These are the fields the substantial-modification engine watches, so every
 * save here runs through the change ledger and may produce a verdict. Before
 * this existed the registry was write-once: a system could be created and
 * classified, but never corrected — which also meant the tripwire watched
 * fields no screen could change.
 *
 * Deliberately NOT editable here: risk category and Annex III category. Those
 * are the classification wizard's output, and letting them be hand-edited in a
 * side sheet would bypass the reasoning the wizard records.
 */

export interface EditableAiSystem {
  id: string;
  name: string;
  description: string | null;
  purpose: string | null;
  provider: string | null;
  providerType: string | null;
  version: string | null;
  humanOversightType: string | null;
}

const OVERSIGHT_OPTIONS = [
  'human_in_the_loop',
  'human_on_the_loop',
  'human_in_command',
  'none',
] as const;

const PROVIDER_TYPES = [
  'in_house',
  'third_party',
  'open_source',
  'modified_third_party',
] as const;

export function EditAiSystemSheet({
  orgId,
  system,
}: {
  orgId: string;
  system: EditableAiSystem;
}) {
  const t = useTranslations('aiSystems.edit');
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const [isOpen, setIsOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: system.name ?? '',
    description: system.description ?? '',
    purpose: system.purpose ?? '',
    provider: system.provider ?? '',
    providerType: system.providerType ?? 'third_party',
    version: system.version ?? '',
    humanOversightType: system.humanOversightType ?? '',
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/ai-systems/${system.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-Id': orgId,
        },
        body: JSON.stringify({
          name: form.name,
          description: form.description || null,
          purpose: form.purpose || null,
          provider: form.provider || null,
          providerType: form.providerType,
          version: form.version || null,
          // Empty means "not determined" — send null rather than an invalid
          // enum value.
          ...(form.humanOversightType
            ? { humanOversightType: form.humanOversightType }
            : {}),
        }),
        credentials: 'include',
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.message ?? `HTTP ${res.status}`);
      setIsOpen(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
      >
        {t('action')}
      </button>
    );
  }

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/50"
        onClick={() => setIsOpen(false)}
      />
      <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l bg-background shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b px-6 py-4">
          <h2 className="text-lg font-semibold">{t('title')}</h2>
          <button
            onClick={() => setIsOpen(false)}
            className="text-muted-foreground hover:text-foreground"
            aria-label={t('close')}
          >
            ✕
          </button>
        </div>

        <form onSubmit={save} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
            <p className="rounded-md border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              {t('ledgerNotice')}
            </p>

            <Field label={t('name')}>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label={t('purpose')} hint={t('purposeHint')}>
              <textarea
                rows={3}
                value={form.purpose}
                onChange={(e) => setForm({ ...form, purpose: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label={t('description')}>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label={t('provider')} hint={t('providerHint')}>
              <input
                value={form.provider}
                onChange={(e) => setForm({ ...form, provider: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label={t('providerType')}>
              <select
                value={form.providerType}
                onChange={(e) => setForm({ ...form, providerType: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                {PROVIDER_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {t(`providerTypes.${p}`)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label={t('version')}>
              <input
                value={form.version}
                onChange={(e) => setForm({ ...form, version: e.target.value })}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </Field>

            <Field label={t('humanOversight')} hint={t('humanOversightHint')}>
              <select
                value={form.humanOversightType}
                onChange={(e) =>
                  setForm({ ...form, humanOversightType: e.target.value })
                }
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              >
                <option value="">{t('notDetermined')}</option>
                {OVERSIGHT_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {t(`oversight.${o}`)}
                  </option>
                ))}
              </select>
            </Field>

            {error && (
              <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {error}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t px-6 py-4">
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {saving ? t('saving') : t('save')}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
