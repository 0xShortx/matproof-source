'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api-client';

interface GhgData {
  id?: string;
  reportingYear?: number;
  scope1Total?: number | null;
  scope1Method?: string | null;
  scope1Sources?: string | null;
  scope2LocationBased?: number | null;
  scope2MarketBased?: number | null;
  scope2Method?: string | null;
  scope2Sources?: string | null;
  reductionTargetPct?: number | null;
  reductionTargetYear?: number | null;
  baselineYear?: number | null;
  baselineEmissions?: number | null;
  isVerified?: boolean;
  verifierName?: string | null;
  methodologyNotes?: string | null;
  exclusionNotes?: string | null;
}

interface GhgFormProps {
  ghg: GhgData | null;
  orgId: string;
}

export function GhgForm({ ghg, orgId }: GhgFormProps) {
  const t = useTranslations('csrdOwn');
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Scope 1
  const [scope1Total, setScope1Total] = useState(ghg?.scope1Total?.toString() || '');
  const [scope1Method, setScope1Method] = useState(ghg?.scope1Method || '');
  const [scope1Sources, setScope1Sources] = useState(ghg?.scope1Sources || '');

  // Scope 2
  const [scope2LocationBased, setScope2LocationBased] = useState(
    ghg?.scope2LocationBased?.toString() || '',
  );
  const [scope2MarketBased, setScope2MarketBased] = useState(
    ghg?.scope2MarketBased?.toString() || '',
  );
  const [scope2Method, setScope2Method] = useState(ghg?.scope2Method || '');
  const [scope2Sources, setScope2Sources] = useState(ghg?.scope2Sources || '');

  // Reduction Targets
  const [reductionTargetPct, setReductionTargetPct] = useState(
    ghg?.reductionTargetPct?.toString() || '',
  );
  const [reductionTargetYear, setReductionTargetYear] = useState(
    ghg?.reductionTargetYear?.toString() || '',
  );
  const [baselineYear, setBaselineYear] = useState(ghg?.baselineYear?.toString() || '');
  const [baselineEmissions, setBaselineEmissions] = useState(
    ghg?.baselineEmissions?.toString() || '',
  );

  // Verification
  const [verified, setVerified] = useState(ghg?.isVerified ?? false);
  const [verifierName, setVerifierName] = useState(ghg?.verifierName || '');

  // Notes
  const [methodologyNotes, setMethodologyNotes] = useState(ghg?.methodologyNotes || '');
  const [exclusions, setExclusions] = useState(ghg?.exclusionNotes || '');

  const parseNum = (v: string) => (v ? parseFloat(v) : null);
  const parseInt_ = (v: string) => (v ? parseInt(v, 10) : null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);

    const body = {
      reportingYear: 2025,
      scope1Total: parseNum(scope1Total),
      scope1Method: scope1Method || null,
      scope1Sources: scope1Sources || null,
      scope2LocationBased: parseNum(scope2LocationBased),
      scope2MarketBased: parseNum(scope2MarketBased),
      scope2Method: scope2Method || null,
      scope2Sources: scope2Sources || null,
      reductionTargetPct: parseNum(reductionTargetPct),
      reductionTargetYear: parseInt_(reductionTargetYear),
      baselineYear: parseInt_(baselineYear),
      baselineEmissions: parseNum(baselineEmissions),
      isVerified: verified,
      verifierName: verifierName || null,
      methodologyNotes: methodologyNotes || null,
      exclusionNotes: exclusions || null,
    };

    try {
      const res = await api.post('/v1/csrd/own/ghg', body, orgId);

      if (res.error || res.status >= 400) {
        const msg = res.error ?? t('ghg.saveFailed');
        setError(msg);
        toast.error(msg);
        return;
      }

      setSaved(true);
      toast.success(t('ghg.saveSuccess'));
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('ghg.saveFailed');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Scope 1 */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">{t('ghg.scope1.title')}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope1.total')}
            </label>
            <input
              type="number"
              step="0.01"
              value={scope1Total}
              onChange={(e) => setScope1Total(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="tCO2e"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope1.method')}
            </label>
            <input
              value={scope1Method}
              onChange={(e) => setScope1Method(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.scope1.methodPlaceholder')}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope1.sources')}
            </label>
            <textarea
              value={scope1Sources}
              onChange={(e) => setScope1Sources(e.target.value)}
              rows={2}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.scope1.sourcesPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* Scope 2 */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">{t('ghg.scope2.title')}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope2.locationBased')}
            </label>
            <input
              type="number"
              step="0.01"
              value={scope2LocationBased}
              onChange={(e) => setScope2LocationBased(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="tCO2e"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope2.marketBased')}
            </label>
            <input
              type="number"
              step="0.01"
              value={scope2MarketBased}
              onChange={(e) => setScope2MarketBased(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="tCO2e"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope2.method')}
            </label>
            <input
              value={scope2Method}
              onChange={(e) => setScope2Method(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.scope2.methodPlaceholder')}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.scope2.sources')}
            </label>
            <textarea
              value={scope2Sources}
              onChange={(e) => setScope2Sources(e.target.value)}
              rows={2}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.scope2.sourcesPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* Reduction Targets */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">{t('ghg.reductionTargets.title')}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.reductionTargets.targetPct')}
            </label>
            <input
              type="number"
              step="0.1"
              value={reductionTargetPct}
              onChange={(e) => setReductionTargetPct(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="%"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.reductionTargets.targetYear')}
            </label>
            <input
              type="number"
              value={reductionTargetYear}
              onChange={(e) => setReductionTargetYear(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="2030"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.reductionTargets.baselineYear')}
            </label>
            <input
              type="number"
              value={baselineYear}
              onChange={(e) => setBaselineYear(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="2020"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.reductionTargets.baselineEmissions')}
            </label>
            <input
              type="number"
              step="0.01"
              value={baselineEmissions}
              onChange={(e) => setBaselineEmissions(e.target.value)}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder="tCO2e"
            />
          </div>
        </div>
      </section>

      {/* Verification */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">{t('ghg.verification.title')}</h3>
        <div className="space-y-4">
          <label className="flex items-center gap-3 cursor-pointer">
            <button
              type="button"
              role="switch"
              aria-checked={verified}
              onClick={() => setVerified(!verified)}
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                verified ? 'bg-primary' : 'bg-muted'
              }`}
            >
              <span
                className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${
                  verified ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
            <span className="text-sm">{t('ghg.verification.verified')}</span>
          </label>
          {verified && (
            <div>
              <label className="mb-1 block text-sm font-medium">
                {t('ghg.verification.verifierName')}
              </label>
              <input
                value={verifierName}
                onChange={(e) => setVerifierName(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
                placeholder={t('ghg.verification.verifierNamePlaceholder')}
              />
            </div>
          )}
        </div>
      </section>

      {/* Notes */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">{t('ghg.notes.title')}</h3>
        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.notes.methodology')}
            </label>
            <textarea
              value={methodologyNotes}
              onChange={(e) => setMethodologyNotes(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.notes.methodologyPlaceholder')}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('ghg.notes.exclusions')}
            </label>
            <textarea
              value={exclusions}
              onChange={(e) => setExclusions(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('ghg.notes.exclusionsPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* Save */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? t('ghg.saving') : t('ghg.save')}
        </button>
        {saved && (
          <span className="text-sm text-green-600">{t('ghg.savedSuccess')}</span>
        )}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}
