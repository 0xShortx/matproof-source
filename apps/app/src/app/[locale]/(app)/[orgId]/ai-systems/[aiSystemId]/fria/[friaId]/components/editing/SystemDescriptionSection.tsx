'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { SelectField, TextField } from './fields';

interface SystemDescription {
  processes?: string;
  intendedPurpose?: string;
  frequencyOfUse?: 'continuous' | 'daily' | 'weekly' | 'monthly' | 'event_driven';
  durationOfUse?: string;
  deploymentContext?: string;
}

const FREQ_OPTIONS = [
  { value: 'continuous' as const, label: 'continuous' },
  { value: 'daily' as const, label: 'daily' },
  { value: 'weekly' as const, label: 'weekly' },
  { value: 'monthly' as const, label: 'monthly' },
  { value: 'event_driven' as const, label: 'event-driven' },
];

interface Props {
  orgId: string;
  friaId: string;
  locked: boolean;
  value: SystemDescription | null;
}

export function SystemDescriptionSection({ orgId, friaId, locked, value }: Props) {
  const t = useTranslations('aiSystems.fria');
  const initial: SystemDescription = value ?? {
    processes: '',
    intendedPurpose: '',
    frequencyOfUse: 'continuous',
    durationOfUse: '',
    deploymentContext: '',
  };

  return (
    <SectionEditor<SystemDescription>
      title={t('sections.systemDescription')}
      article={t('sections.systemDescriptionArticle')}
      orgId={orgId}
      friaId={friaId}
      locked={locked}
      initial={initial}
      empty={!value}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ systemDescription: s })}
      renderView={(s) => (
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <Field label={t('fields.processes')}>{s.processes ?? '-'}</Field>
          <Field label={t('fields.intendedPurpose')}>{s.intendedPurpose ?? '-'}</Field>
          <Field label={t('fields.frequencyOfUse')}>{s.frequencyOfUse ?? '-'}</Field>
          <Field label={t('fields.durationOfUse')}>{s.durationOfUse ?? '-'}</Field>
          <Field label={t('fields.deploymentContext')}>{s.deploymentContext ?? '-'}</Field>
        </dl>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="sd-processes"
            label={t('fields.processes')}
            value={s.processes ?? ''}
            onChange={(v) => set({ ...s, processes: v })}
            multiline
          />
          <TextField
            id="sd-purpose"
            label={t('fields.intendedPurpose')}
            value={s.intendedPurpose ?? ''}
            onChange={(v) => set({ ...s, intendedPurpose: v })}
            multiline
          />
          <SelectField
            id="sd-freq"
            label={t('fields.frequencyOfUse')}
            value={s.frequencyOfUse ?? 'continuous'}
            options={FREQ_OPTIONS}
            onChange={(v) => set({ ...s, frequencyOfUse: v })}
          />
          <TextField
            id="sd-duration"
            label={t('fields.durationOfUse')}
            value={s.durationOfUse ?? ''}
            onChange={(v) => set({ ...s, durationOfUse: v })}
          />
          <div className="sm:col-span-2">
            <TextField
              id="sd-context"
              label={t('fields.deploymentContext')}
              value={s.deploymentContext ?? ''}
              onChange={(v) => set({ ...s, deploymentContext: v })}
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
      <dd className="mt-1">{children}</dd>
    </div>
  );
}
