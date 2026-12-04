'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ChipArrayField, SelectField, TextField } from './fields';

type ReviewFrequency = 'continuous' | 'monthly' | 'quarterly' | 'yearly';

interface PostMarketMonitoring {
  monitoringObjectives?: string;
  monitoringSources?: string[];
  reviewFrequency?: ReviewFrequency;
  responsibleRoles?: string[];
  incidentReportingProcedure?: string;
  serioustIncidentThreshold?: string;
  feedbackLoopToRiskManagement?: string;
}

const FREQ_OPTS = [
  { value: 'continuous' as const, label: 'Continuous' },
  { value: 'monthly' as const, label: 'Monthly' },
  { value: 'quarterly' as const, label: 'Quarterly' },
  { value: 'yearly' as const, label: 'Yearly' },
];

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: PostMarketMonitoring | null;
}

export function PostMarketMonitoringSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: PostMarketMonitoring = value ?? {};

  return (
    <SectionEditor<PostMarketMonitoring>
      title={t('sections.postMarketMonitoring.title')}
      article={t('sections.postMarketMonitoring.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ postMarketMonitoring: s })}
      renderView={(s) => (
        <div className="space-y-3 text-sm">
          {(['monitoringObjectives', 'incidentReportingProcedure', 'serioustIncidentThreshold', 'feedbackLoopToRiskManagement'] as const).map((k) =>
            s[k] ? (
              <Field key={k} label={t(`sections.postMarketMonitoring.fields.${k}`)}>
                {s[k]}
              </Field>
            ) : null,
          )}
          {s.reviewFrequency && (
            <Field label={t('sections.postMarketMonitoring.fields.reviewFrequency')}>
              <span className="capitalize">{s.reviewFrequency}</span>
            </Field>
          )}
          {(['monitoringSources', 'responsibleRoles'] as const).map((k) =>
            (s[k]?.length ?? 0) > 0 ? (
              <Field key={k} label={t(`sections.postMarketMonitoring.fields.${k}`)}>
                {(s[k] as string[]).join(', ')}
              </Field>
            ) : null,
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <TextField
              id="pmm-objectives"
              label={t('sections.postMarketMonitoring.fields.monitoringObjectives')}
              value={s.monitoringObjectives ?? ''}
              onChange={(v) => set({ ...s, monitoringObjectives: v })}
              multiline
            />
          </div>
          <ChipArrayField
            id="pmm-sources"
            label={t('sections.postMarketMonitoring.fields.monitoringSources')}
            value={s.monitoringSources ?? []}
            onChange={(v) => set({ ...s, monitoringSources: v })}
          />
          <SelectField
            id="pmm-freq"
            label={t('sections.postMarketMonitoring.fields.reviewFrequency')}
            value={s.reviewFrequency ?? 'quarterly'}
            options={FREQ_OPTS}
            onChange={(v) => set({ ...s, reviewFrequency: v })}
          />
          <ChipArrayField
            id="pmm-roles"
            label={t('sections.postMarketMonitoring.fields.responsibleRoles')}
            value={s.responsibleRoles ?? []}
            onChange={(v) => set({ ...s, responsibleRoles: v })}
          />
          <TextField
            id="pmm-threshold"
            label={t('sections.postMarketMonitoring.fields.serioustIncidentThreshold')}
            value={s.serioustIncidentThreshold ?? ''}
            onChange={(v) => set({ ...s, serioustIncidentThreshold: v })}
            multiline
          />
          <div className="sm:col-span-2">
            <TextField
              id="pmm-incident"
              label={t('sections.postMarketMonitoring.fields.incidentReportingProcedure')}
              value={s.incidentReportingProcedure ?? ''}
              onChange={(v) => set({ ...s, incidentReportingProcedure: v })}
              multiline
            />
          </div>
          <div className="sm:col-span-2">
            <TextField
              id="pmm-feedback"
              label={t('sections.postMarketMonitoring.fields.feedbackLoopToRiskManagement')}
              value={s.feedbackLoopToRiskManagement ?? ''}
              onChange={(v) => set({ ...s, feedbackLoopToRiskManagement: v })}
              multiline
            />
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
