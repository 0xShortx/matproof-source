'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';

const ASSURANCE_STATUSES = [
  'not_started',
  'planning',
  'fieldwork',
  'review',
  'completed',
  'signed_off',
] as const;

type AssuranceStatus = (typeof ASSURANCE_STATUSES)[number];

interface AssuranceData {
  id: string;
  reportingYear: number;
  assuranceProvider: string;
  assuranceLevel: string;
  status: string;
  scope: string | null;
  findings: unknown;
  certificateS3Key: string | null;
  engagementLetterS3Key: string | null;
  startDate: string | null;
  completedDate: string | null;
  notes: string | null;
}

interface AssuranceFormProps {
  assurance: AssuranceData | null;
  orgId: string;
}

export function AssuranceForm({ assurance, orgId }: AssuranceFormProps) {
  const t = useTranslations('csrdOwn');
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [provider, setProvider] = useState(assurance?.assuranceProvider ?? '');
  const [level, setLevel] = useState(assurance?.assuranceLevel ?? 'limited');
  const [scope, setScope] = useState(assurance?.scope ?? '');
  const [notes, setNotes] = useState(assurance?.notes ?? '');

  const currentStatus = (assurance?.status ?? 'not_started') as AssuranceStatus;
  const currentStatusIdx = ASSURANCE_STATUSES.indexOf(currentStatus);

  const handleSave = async () => {
    if (!provider) {
      setError(t('assurance.providerRequired'));
      return;
    }

    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/assurance`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
          body: JSON.stringify({
            reportingYear: 2025,
            assuranceProvider: provider,
            assuranceLevel: level,
            scope: scope || undefined,
            notes: notes || undefined,
          }),
        },
      );

      if (res.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(t('assurance.saveFailed'));
      }
    } catch {
      setError(t('assurance.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleAdvanceStatus = async () => {
    if (!assurance?.id) return;
    const nextIdx = currentStatusIdx + 1;
    if (nextIdx >= ASSURANCE_STATUSES.length) return;

    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const body: Record<string, unknown> = {
        status: ASSURANCE_STATUSES[nextIdx],
      };

      // Auto-set dates on status transitions
      if (ASSURANCE_STATUSES[nextIdx] === 'planning') {
        body.startDate = new Date().toISOString();
      }
      if (ASSURANCE_STATUSES[nextIdx] === 'completed') {
        body.completedDate = new Date().toISOString();
      }

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/assurance/${assurance.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
          body: JSON.stringify(body),
        },
      );

      if (res.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(t('assurance.advanceFailed'));
      }
    } catch {
      setError(t('assurance.advanceFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Status Timeline */}
      {assurance && (
        <section className="rounded-lg border p-5">
          <h3 className="mb-4 text-base font-semibold">
            {t('assurance.statusTimeline')}
          </h3>
          <div className="flex items-center gap-1">
            {ASSURANCE_STATUSES.map((status, idx) => {
              const isActive = idx <= currentStatusIdx;
              const isCurrent = idx === currentStatusIdx;
              return (
                <div key={status} className="flex items-center gap-1 flex-1">
                  <div className="flex flex-col items-center flex-1">
                    <div
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-medium ${
                        isCurrent
                          ? 'bg-primary text-primary-foreground'
                          : isActive
                            ? 'bg-primary/20 text-primary'
                            : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {idx + 1}
                    </div>
                    <span className="mt-1 text-xs text-center whitespace-nowrap">
                      {t(`assurance.status.${status}`)}
                    </span>
                  </div>
                  {idx < ASSURANCE_STATUSES.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 ${
                        idx < currentStatusIdx ? 'bg-primary' : 'bg-muted'
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
          {currentStatusIdx < ASSURANCE_STATUSES.length - 1 && (
            <div className="mt-4">
              <button
                onClick={handleAdvanceStatus}
                disabled={saving}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saving
                  ? t('assurance.advancing')
                  : t('assurance.advanceTo', {
                      status: t(
                        `assurance.status.${ASSURANCE_STATUSES[currentStatusIdx + 1]}`,
                      ),
                    })}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Assurance Details Form */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('assurance.details')}
        </h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('assurance.provider')} *
            </label>
            <input
              type="text"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('assurance.providerPlaceholder')}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('assurance.level')}
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLevel('limited')}
                className={`flex-1 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${
                  level === 'limited'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'hover:bg-muted/50'
                }`}
              >
                {t('assurance.levelLimited')}
              </button>
              <button
                type="button"
                onClick={() => setLevel('reasonable')}
                className={`flex-1 rounded-md border px-4 py-2 text-sm font-medium transition-colors ${
                  level === 'reasonable'
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'hover:bg-muted/50'
                }`}
              >
                {t('assurance.levelReasonable')}
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('assurance.scope')}
            </label>
            <textarea
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('assurance.scopePlaceholder')}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('assurance.notes')}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('assurance.notesPlaceholder')}
            />
          </div>

          {/* Certificate upload placeholder */}
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('assurance.certificate')}
            </label>
            <div className="flex items-center justify-center rounded-md border-2 border-dashed p-6 text-sm text-muted-foreground">
              {assurance?.certificateS3Key
                ? t('assurance.certificateUploaded')
                : t('assurance.certificatePlaceholder')}
            </div>
          </div>
        </div>
      </section>

      {/* Dates */}
      {assurance && (assurance.startDate || assurance.completedDate) && (
        <section className="rounded-lg border p-5">
          <h3 className="mb-4 text-base font-semibold">
            {t('assurance.dates')}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {assurance.startDate && (
              <div>
                <div className="text-sm text-muted-foreground">
                  {t('assurance.startDate')}
                </div>
                <div className="font-medium">
                  {new Date(assurance.startDate).toLocaleDateString()}
                </div>
              </div>
            )}
            {assurance.completedDate && (
              <div>
                <div className="text-sm text-muted-foreground">
                  {t('assurance.completedDate')}
                </div>
                <div className="font-medium">
                  {new Date(assurance.completedDate).toLocaleDateString()}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Save */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? t('assurance.saving') : t('assurance.save')}
        </button>
        {saved && (
          <span className="text-sm text-green-600">
            {t('assurance.savedSuccess')}
          </span>
        )}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}
