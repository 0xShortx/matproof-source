'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { TextField } from './fields';

interface MonitoringControlling {
  monitoringCapabilities?: string;
  outputAccuracy?: string;
  expectedAccuracyLevels?: string;
  predictableUnintendedOutcomes?: string;
  humanOversightMeasures?: string;
  inputDataSpecifications?: string;
}

const FIELDS = [
  'monitoringCapabilities',
  'outputAccuracy',
  'expectedAccuracyLevels',
  'predictableUnintendedOutcomes',
  'humanOversightMeasures',
  'inputDataSpecifications',
] as const;

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: MonitoringControlling | null;
}

export function MonitoringControllingSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: MonitoringControlling = value ?? {};

  return (
    <SectionEditor<MonitoringControlling>
      title={t('sections.monitoringControlling.title')}
      article={t('sections.monitoringControlling.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ monitoringControlling: s })}
      renderView={(s) => (
        <dl className="space-y-3 text-sm">
          {FIELDS.map((k) => (
            <div key={k}>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t(`sections.monitoringControlling.fields.${k}`)}
              </dt>
              <dd className="mt-1 whitespace-pre-wrap">{s[k] ?? '-'}</dd>
            </div>
          ))}
        </dl>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {FIELDS.map((k) => (
            <TextField
              key={k}
              id={`mc-${k}`}
              label={t(`sections.monitoringControlling.fields.${k}`)}
              value={s[k] ?? ''}
              onChange={(v) => set({ ...s, [k]: v })}
              multiline
            />
          ))}
        </div>
      )}
    />
  );
}
