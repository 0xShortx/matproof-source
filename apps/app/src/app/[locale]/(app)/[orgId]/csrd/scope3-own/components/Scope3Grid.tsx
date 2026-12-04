'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';

const SCOPE3_CATEGORIES = [
  { key: 'cat_1_purchased_goods', label: 'Purchased goods & services' },
  { key: 'cat_2_capital_goods', label: 'Capital goods' },
  { key: 'cat_3_fuel_energy', label: 'Fuel & energy-related activities' },
  { key: 'cat_4_upstream_transport', label: 'Upstream transportation' },
  { key: 'cat_5_waste', label: 'Waste generated in operations' },
  { key: 'cat_6_business_travel', label: 'Business travel' },
  { key: 'cat_7_employee_commute', label: 'Employee commuting' },
  { key: 'cat_8_upstream_leased', label: 'Upstream leased assets' },
  { key: 'cat_9_downstream_transport', label: 'Downstream transportation' },
  { key: 'cat_10_processing', label: 'Processing of sold products' },
  { key: 'cat_11_use_of_sold', label: 'Use of sold products' },
  { key: 'cat_12_end_of_life', label: 'End-of-life treatment' },
  { key: 'cat_13_downstream_leased', label: 'Downstream leased assets' },
  { key: 'cat_14_franchises', label: 'Franchises' },
  { key: 'cat_15_investments', label: 'Investments' },
] as const;

const CALCULATION_METHODS = [
  { value: 'spend_based', label: 'Spend-based' },
  { value: 'average_data', label: 'Average data' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'supplier_specific', label: 'Supplier-specific' },
];

const DATA_QUALITY_LEVELS = [
  { value: 'no_data', label: 'No data' },
  { value: 'estimated', label: 'Estimated' },
  { value: 'spend_based', label: 'Spend-based' },
  { value: 'average_data', label: 'Average data' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'supplier_specific', label: 'Supplier-specific' },
];

interface Scope3Record {
  id: string;
  reportingYear: number;
  category: string;
  activityAmount: number;
  activityUnit: string;
  emissionFactorKgCo2e: number;
  emissionFactorSource: string;
  totalEmissionsTco2e: number;
  calculationMethod: string;
  dataQuality: string;
  isMaterialCategory: boolean;
  notes: string | null;
}

interface Scope3GridProps {
  existingData: Scope3Record[];
  orgId: string;
}

export function Scope3Grid({ existingData, orgId }: Scope3GridProps) {
  const t = useTranslations('csrdOwn');
  const router = useRouter();
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);

  const dataByCategory = new Map(existingData.map((r) => [r.category, r]));

  return (
    <div className="space-y-3">
      {SCOPE3_CATEGORIES.map((cat, idx) => {
        const existing = dataByCategory.get(cat.key);
        const isExpanded = expandedCategory === cat.key;

        return (
          <div key={cat.key} className="rounded-lg border">
            <button
              type="button"
              onClick={() =>
                setExpandedCategory(isExpanded ? null : cat.key)
              }
              className="flex w-full items-center justify-between p-4 text-left hover:bg-muted/50"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-muted text-xs font-medium">
                  {idx + 1}
                </span>
                <div>
                  <div className="font-medium">{cat.label}</div>
                  {existing && (
                    <div className="text-sm text-muted-foreground">
                      {existing.totalEmissionsTco2e.toLocaleString()} tCO2e
                      {existing.isMaterialCategory && (
                        <span className="ml-2 inline-block rounded bg-primary/10 px-1.5 py-0.5 text-xs font-medium text-primary">
                          {t('scope3Own.material')}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <span
                className={`text-muted-foreground transition-transform ${isExpanded ? 'rotate-180' : ''}`}
              >
                &#9662;
              </span>
            </button>

            {isExpanded && (
              <CategoryForm
                categoryKey={cat.key}
                existing={existing ?? null}
                orgId={orgId}
                onSaved={() => router.refresh()}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function CategoryForm({
  categoryKey,
  existing,
  orgId,
  onSaved,
}: {
  categoryKey: string;
  existing: Scope3Record | null;
  orgId: string;
  onSaved: () => void;
}) {
  const t = useTranslations('csrdOwn');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [activityAmount, setActivityAmount] = useState(
    existing?.activityAmount?.toString() ?? '',
  );
  const [activityUnit, setActivityUnit] = useState(
    existing?.activityUnit ?? '',
  );
  const [emissionFactorKgCo2e, setEmissionFactorKgCo2e] = useState(
    existing?.emissionFactorKgCo2e?.toString() ?? '',
  );
  const [emissionFactorSource, setEmissionFactorSource] = useState(
    existing?.emissionFactorSource ?? '',
  );
  const [calculationMethod, setCalculationMethod] = useState(
    existing?.calculationMethod ?? 'spend_based',
  );
  const [dataQuality, setDataQuality] = useState(
    existing?.dataQuality ?? 'no_data',
  );
  const [isMaterialCategory, setIsMaterialCategory] = useState(
    existing?.isMaterialCategory ?? false,
  );
  const [notes, setNotes] = useState(existing?.notes ?? '');

  const calculatedTotal =
    activityAmount && emissionFactorKgCo2e
      ? (parseFloat(activityAmount) * parseFloat(emissionFactorKgCo2e)) / 1000
      : 0;

  const handleSave = async () => {
    if (!activityAmount || !activityUnit || !emissionFactorKgCo2e || !emissionFactorSource) {
      setError(t('scope3Own.fillRequired'));
      return;
    }

    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/scope3`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
          body: JSON.stringify({
            reportingYear: 2025,
            category: categoryKey,
            activityAmount: parseFloat(activityAmount),
            activityUnit,
            emissionFactorKgCo2e: parseFloat(emissionFactorKgCo2e),
            emissionFactorSource,
            calculationMethod,
            dataQuality,
            isMaterialCategory,
            notes: notes || undefined,
          }),
        },
      );

      if (res.ok) {
        setSaved(true);
        onSaved();
      } else {
        setError(t('scope3Own.saveFailed'));
      }
    } catch {
      setError(t('scope3Own.saveFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;

    setSaving(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/scope3/${existing.id}`,
        {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
        },
      );

      if (res.ok) {
        onSaved();
      } else {
        setError(t('scope3Own.deleteFailed'));
      }
    } catch {
      setError(t('scope3Own.deleteFailed'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="border-t p-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.activityAmount')} *
          </label>
          <input
            type="number"
            step="any"
            value={activityAmount}
            onChange={(e) => setActivityAmount(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            placeholder="e.g. 1500"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.activityUnit')} *
          </label>
          <input
            type="text"
            value={activityUnit}
            onChange={(e) => setActivityUnit(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            placeholder="e.g. tonnes, km, EUR"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.emissionFactor')} *
          </label>
          <input
            type="number"
            step="any"
            value={emissionFactorKgCo2e}
            onChange={(e) => setEmissionFactorKgCo2e(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            placeholder="kg CO2e per unit"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.emissionFactorSource')} *
          </label>
          <input
            type="text"
            value={emissionFactorSource}
            onChange={(e) => setEmissionFactorSource(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            placeholder="e.g. DEFRA 2024, Climatiq"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.calculationMethod')}
          </label>
          <select
            value={calculationMethod}
            onChange={(e) => setCalculationMethod(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          >
            {CALCULATION_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('scope3Own.dataQuality')}
          </label>
          <select
            value={dataQuality}
            onChange={(e) => setDataQuality(e.target.value)}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          >
            {DATA_QUALITY_LEVELS.map((q) => (
              <option key={q.value} value={q.value}>
                {q.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Calculated total */}
      {calculatedTotal > 0 && (
        <div className="rounded-md bg-muted/50 p-3 text-sm">
          <span className="font-medium">{t('scope3Own.calculatedTotal')}:</span>{' '}
          {(Math.round(calculatedTotal * 100) / 100).toLocaleString()} tCO2e
        </div>
      )}

      {/* Material toggle */}
      <label className="flex items-center gap-3 cursor-pointer">
        <button
          type="button"
          role="switch"
          aria-checked={isMaterialCategory}
          onClick={() => setIsMaterialCategory(!isMaterialCategory)}
          className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
            isMaterialCategory ? 'bg-primary' : 'bg-muted'
          }`}
        >
          <span
            className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${
              isMaterialCategory ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
        <span className="text-sm">{t('scope3Own.markAsMaterial')}</span>
      </label>

      {/* Notes */}
      <div>
        <label className="mb-1 block text-sm font-medium">
          {t('scope3Own.notes')}
        </label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          placeholder={t('scope3Own.notesPlaceholder')}
        />
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="rounded-md bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? t('scope3Own.saving') : t('scope3Own.save')}
        </button>
        {existing && (
          <button
            onClick={handleDelete}
            disabled={saving}
            className="rounded-md border border-red-300 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            {t('scope3Own.delete')}
          </button>
        )}
        {saved && (
          <span className="text-sm text-green-600">
            {t('scope3Own.savedSuccess')}
          </span>
        )}
        {error && <span className="text-sm text-red-600">{error}</span>}
      </div>
    </div>
  );
}
