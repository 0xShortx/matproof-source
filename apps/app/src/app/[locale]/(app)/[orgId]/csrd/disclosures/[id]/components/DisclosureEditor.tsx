'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';

interface Disclosure {
  id: string;
  esrsStandard: string;
  disclosureRef: string;
  title: string;
  narrative: string | null;
  dataPoints: any;
  status: string;
  evidenceNotes: string | null;
  reportingYear: number;
}

const STATUSES = [
  'not_started',
  'in_progress',
  'draft',
  'under_review',
  'approved',
  'published',
];

export function DisclosureEditor({
  disclosure,
  orgId,
}: {
  disclosure: Disclosure;
  orgId: string;
}) {
  const t = useTranslations('csrdOwn');
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [narrative, setNarrative] = useState(disclosure.narrative || '');
  const [dataPointsStr, setDataPointsStr] = useState(
    disclosure.dataPoints ? JSON.stringify(disclosure.dataPoints, null, 2) : '{}',
  );
  const [status, setStatus] = useState(disclosure.status);
  const [evidenceNotes, setEvidenceNotes] = useState(disclosure.evidenceNotes || '');

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);

    let dataPoints: any;
    try {
      dataPoints = JSON.parse(dataPointsStr);
    } catch {
      setError(t('disclosures.invalidJson'));
      setSaving(false);
      return;
    }

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/disclosures/${disclosure.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
          body: JSON.stringify({
            narrative,
            dataPoints,
            status,
            evidenceNotes: evidenceNotes || null,
          }),
        },
      );

      if (res.ok) {
        setSaved(true);
        router.refresh();
      } else {
        setError(t('disclosures.saveFailed'));
      }
    } catch {
      setError(t('disclosures.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Status */}
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('disclosures.status')}
        </label>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-full max-w-xs rounded-md border bg-background px-3 py-2 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>

      {/* Narrative Response */}
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('disclosures.narrative')}
        </label>
        <textarea
          value={narrative}
          onChange={(e) => setNarrative(e.target.value)}
          rows={10}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          placeholder={t('disclosures.narrativePlaceholder')}
        />
      </div>

      {/* Data Points (JSON) */}
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('disclosures.dataPoints')}
        </label>
        <textarea
          value={dataPointsStr}
          onChange={(e) => setDataPointsStr(e.target.value)}
          rows={8}
          className="w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
          placeholder='{ "key": "value" }'
        />
      </div>

      {/* Evidence Notes */}
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('disclosures.evidenceNotes')}
        </label>
        <textarea
          value={evidenceNotes}
          onChange={(e) => setEvidenceNotes(e.target.value)}
          rows={4}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          placeholder={t('disclosures.evidenceNotesPlaceholder')}
        />
      </div>

      {/* Save */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? t('disclosures.saving') : t('disclosures.save')}
        </button>
        {saved && (
          <span className="text-sm text-green-600">{t('disclosures.savedSuccess')}</span>
        )}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}
