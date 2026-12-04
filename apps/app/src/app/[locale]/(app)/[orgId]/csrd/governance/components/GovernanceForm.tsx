'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { useRouter } from '@/i18n/navigation';
import { api } from '@/lib/api-client';

interface GovernanceData {
  id?: string;
  reportingYear?: number;
  boardHasSustainabilityOversight?: boolean;
  sustainabilityCommitteeExists?: boolean;
  boardSustainabilityExpertise?: string | null;
  sustainabilityIntegratedInStrategy?: boolean;
  strategyNotes?: string | null;
  sustainabilityLinkedIncentives?: boolean;
  incentiveDetails?: string | null;
  dueDiligenceProcessExists?: boolean;
  dueDiligenceDescription?: string | null;
  sustainabilityRisksInERM?: boolean;
  ermIntegrationNotes?: string | null;
}

interface GovernanceFormProps {
  governance: GovernanceData | null;
  orgId: string;
}

export function GovernanceForm({ governance, orgId }: GovernanceFormProps) {
  const t = useTranslations('csrdOwn');
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // GOV-1
  const [gov1BoardOversight, setGov1BoardOversight] = useState(
    governance?.boardHasSustainabilityOversight ?? false,
  );
  const [gov1CommitteeExists, setGov1CommitteeExists] = useState(
    governance?.sustainabilityCommitteeExists ?? false,
  );
  const [gov1Expertise, setGov1Expertise] = useState(
    governance?.boardSustainabilityExpertise || '',
  );

  // GOV-2
  const [gov2IntegratedInStrategy, setGov2IntegratedInStrategy] = useState(
    governance?.sustainabilityIntegratedInStrategy ?? false,
  );
  const [gov2Notes, setGov2Notes] = useState(governance?.strategyNotes || '');

  // GOV-3
  const [gov3SustainabilityLinkedIncentives, setGov3SustainabilityLinkedIncentives] = useState(
    governance?.sustainabilityLinkedIncentives ?? false,
  );
  const [gov3Details, setGov3Details] = useState(governance?.incentiveDetails || '');

  // GOV-4
  const [gov4DueDiligenceProcess, setGov4DueDiligenceProcess] = useState(
    governance?.dueDiligenceProcessExists ?? false,
  );
  const [gov4Description, setGov4Description] = useState(
    governance?.dueDiligenceDescription || '',
  );

  // GOV-5
  const [gov5RisksInErm, setGov5RisksInErm] = useState(
    governance?.sustainabilityRisksInERM ?? false,
  );
  const [gov5Notes, setGov5Notes] = useState(governance?.ermIntegrationNotes || '');

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);

    const body = {
      reportingYear: 2025,
      boardHasSustainabilityOversight: gov1BoardOversight,
      sustainabilityCommitteeExists: gov1CommitteeExists,
      boardSustainabilityExpertise: gov1Expertise || undefined,
      sustainabilityIntegratedInStrategy: gov2IntegratedInStrategy,
      strategyNotes: gov2Notes || undefined,
      sustainabilityLinkedIncentives: gov3SustainabilityLinkedIncentives,
      incentiveDetails: gov3Details || undefined,
      dueDiligenceProcessExists: gov4DueDiligenceProcess,
      dueDiligenceDescription: gov4Description || undefined,
      sustainabilityRisksInERM: gov5RisksInErm,
      ermIntegrationNotes: gov5Notes || undefined,
    };

    try {
      const res = await api.post('/v1/csrd/own/governance', body, orgId);

      if (res.error || res.status >= 400) {
        const msg = res.error ?? t('governance.saveFailed');
        setError(msg);
        toast.error(msg);
        return;
      }

      setSaved(true);
      toast.success(t('governance.saveSuccess'));
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('governance.saveFailed');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* GOV-1: Board Sustainability Oversight */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('governance.gov1.title')}
        </h3>
        <div className="space-y-4">
          <ToggleRow
            label={t('governance.gov1.boardOversight')}
            checked={gov1BoardOversight}
            onChange={setGov1BoardOversight}
          />
          <ToggleRow
            label={t('governance.gov1.committeeExists')}
            checked={gov1CommitteeExists}
            onChange={setGov1CommitteeExists}
          />
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('governance.gov1.expertise')}
            </label>
            <textarea
              value={gov1Expertise}
              onChange={(e) => setGov1Expertise(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('governance.gov1.expertisePlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* GOV-2: Integrated in Strategy */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('governance.gov2.title')}
        </h3>
        <div className="space-y-4">
          <ToggleRow
            label={t('governance.gov2.integratedInStrategy')}
            checked={gov2IntegratedInStrategy}
            onChange={setGov2IntegratedInStrategy}
          />
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('governance.gov2.notes')}
            </label>
            <textarea
              value={gov2Notes}
              onChange={(e) => setGov2Notes(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('governance.gov2.notesPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* GOV-3: Sustainability-Linked Incentives */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('governance.gov3.title')}
        </h3>
        <div className="space-y-4">
          <ToggleRow
            label={t('governance.gov3.sustainabilityLinkedIncentives')}
            checked={gov3SustainabilityLinkedIncentives}
            onChange={setGov3SustainabilityLinkedIncentives}
          />
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('governance.gov3.details')}
            </label>
            <textarea
              value={gov3Details}
              onChange={(e) => setGov3Details(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('governance.gov3.detailsPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* GOV-4: Due Diligence Process */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('governance.gov4.title')}
        </h3>
        <div className="space-y-4">
          <ToggleRow
            label={t('governance.gov4.dueDiligenceProcess')}
            checked={gov4DueDiligenceProcess}
            onChange={setGov4DueDiligenceProcess}
          />
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('governance.gov4.description')}
            </label>
            <textarea
              value={gov4Description}
              onChange={(e) => setGov4Description(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('governance.gov4.descriptionPlaceholder')}
            />
          </div>
        </div>
      </section>

      {/* GOV-5: Sustainability Risks in ERM */}
      <section className="rounded-lg border p-5">
        <h3 className="mb-4 text-base font-semibold">
          {t('governance.gov5.title')}
        </h3>
        <div className="space-y-4">
          <ToggleRow
            label={t('governance.gov5.risksInErm')}
            checked={gov5RisksInErm}
            onChange={setGov5RisksInErm}
          />
          <div>
            <label className="mb-1 block text-sm font-medium">
              {t('governance.gov5.notes')}
            </label>
            <textarea
              value={gov5Notes}
              onChange={(e) => setGov5Notes(e.target.value)}
              rows={3}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              placeholder={t('governance.gov5.notesPlaceholder')}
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
          {saving ? t('governance.saving') : t('governance.save')}
        </button>
        {saved && (
          <span className="text-sm text-green-600">{t('governance.savedSuccess')}</span>
        )}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
          checked ? 'bg-primary' : 'bg-muted'
        }`}
      >
        <span
          className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
      <span className="text-sm">{label}</span>
    </label>
  );
}
