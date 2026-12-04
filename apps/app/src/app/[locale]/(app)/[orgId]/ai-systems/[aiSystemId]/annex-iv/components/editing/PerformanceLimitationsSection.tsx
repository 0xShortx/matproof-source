'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ArrayField, ChipArrayField, TextField } from './fields';

interface PerformanceMetric {
  name: string;
  value: string;
  rationale?: string | null;
}

interface PerformanceLimitations {
  performanceMetrics?: PerformanceMetric[];
  knownLimitations?: string[];
  foreseeableRiskGroups?: string[];
  inputDataLimitations?: string;
  geographicLimitations?: string[];
  temporalLimitations?: string;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: PerformanceLimitations | null;
}

export function PerformanceLimitationsSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: PerformanceLimitations = value ?? {};

  return (
    <SectionEditor<PerformanceLimitations>
      title={t('sections.performanceLimitations.title')}
      article={t('sections.performanceLimitations.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ performanceLimitations: s })}
      renderView={(s) => (
        <div className="space-y-4 text-sm">
          {(s.performanceMetrics?.length ?? 0) > 0 && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('sections.performanceLimitations.fields.performanceMetrics')}
              </dt>
              <ul className="mt-1 space-y-1">
                {s.performanceMetrics!.map((m, i) => (
                  <li key={i}>
                    <span className="font-medium">{m.name}</span>:{' '}
                    <span className="font-mono">{m.value}</span>
                    {m.rationale && <span className="text-muted-foreground"> — {m.rationale}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(['knownLimitations', 'foreseeableRiskGroups', 'geographicLimitations'] as const).map((k) =>
            (s[k]?.length ?? 0) > 0 ? (
              <Field key={k} label={t(`sections.performanceLimitations.fields.${k}`)}>
                {(s[k] as string[]).join(', ')}
              </Field>
            ) : null,
          )}
          {(['inputDataLimitations', 'temporalLimitations'] as const).map((k) =>
            s[k] ? (
              <Field key={k} label={t(`sections.performanceLimitations.fields.${k}`)}>
                {s[k]}
              </Field>
            ) : null,
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="space-y-4">
          <ArrayField<PerformanceMetric>
            label={t('sections.performanceLimitations.fields.performanceMetrics')}
            rows={s.performanceMetrics ?? []}
            setRows={(rows) => set({ ...s, performanceMetrics: rows })}
            newRow={() => ({ name: '', value: '', rationale: null })}
            rowLabel={(i) => t('sections.performanceLimitations.metricRow', { index: i + 1 })}
            removeLabel={t('editing.remove')}
            addLabel={t('sections.performanceLimitations.addMetric')}
            emptyText={t('sections.performanceLimitations.noMetrics')}
            renderRow={(row, update, i) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TextField
                  id={`pl-metric-${i}-name`}
                  label={t('sections.performanceLimitations.metricFields.name')}
                  value={row.name}
                  onChange={(v) => update({ name: v })}
                  placeholder="accuracy"
                />
                <TextField
                  id={`pl-metric-${i}-value`}
                  label={t('sections.performanceLimitations.metricFields.value')}
                  value={row.value}
                  onChange={(v) => update({ value: v })}
                  placeholder="0.87"
                />
                <TextField
                  id={`pl-metric-${i}-rationale`}
                  label={t('sections.performanceLimitations.metricFields.rationale')}
                  value={row.rationale ?? ''}
                  onChange={(v) => update({ rationale: v || null })}
                />
              </div>
            )}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ChipArrayField
              id="pl-knownLimitations"
              label={t('sections.performanceLimitations.fields.knownLimitations')}
              value={s.knownLimitations ?? []}
              onChange={(v) => set({ ...s, knownLimitations: v })}
            />
            <ChipArrayField
              id="pl-foreseeableRiskGroups"
              label={t('sections.performanceLimitations.fields.foreseeableRiskGroups')}
              value={s.foreseeableRiskGroups ?? []}
              onChange={(v) => set({ ...s, foreseeableRiskGroups: v })}
            />
            <TextField
              id="pl-inputDataLimitations"
              label={t('sections.performanceLimitations.fields.inputDataLimitations')}
              value={s.inputDataLimitations ?? ''}
              onChange={(v) => set({ ...s, inputDataLimitations: v })}
              multiline
            />
            <ChipArrayField
              id="pl-geographicLimitations"
              label={t('sections.performanceLimitations.fields.geographicLimitations')}
              value={s.geographicLimitations ?? []}
              onChange={(v) => set({ ...s, geographicLimitations: v })}
            />
            <div className="sm:col-span-2">
              <TextField
                id="pl-temporalLimitations"
                label={t('sections.performanceLimitations.fields.temporalLimitations')}
                value={s.temporalLimitations ?? ''}
                onChange={(v) => set({ ...s, temporalLimitations: v })}
                multiline
              />
            </div>
          </div>
        </div>
      )}
    />
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
      <dd className="mt-1 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}
