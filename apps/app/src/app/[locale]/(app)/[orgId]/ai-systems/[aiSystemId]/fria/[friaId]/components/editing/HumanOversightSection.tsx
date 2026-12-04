'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { TextField } from './fields';

interface HumanOversight {
  overrideMechanism?: string;
  overseerCompetence?: string;
  overseerAuthority?: string;
  monitoringFrequency?: string;
  deactivationProcedure?: string;
  complaintChannel?: string;
}

interface Props {
  orgId: string;
  friaId: string;
  locked: boolean;
  value: HumanOversight | null;
}

export function HumanOversightSection({ orgId, friaId, locked, value }: Props) {
  const t = useTranslations('aiSystems.fria');
  const initial: HumanOversight = value ?? {};

  return (
    <SectionEditor<HumanOversight>
      title={t('sections.humanOversight')}
      article={t('sections.humanOversightArticle')}
      orgId={orgId}
      friaId={friaId}
      locked={locked}
      initial={initial}
      empty={!value}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ humanOversightMeasures: s })}
      renderView={(s) => (
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <Field label={t('fields.overrideMechanism')}>{s.overrideMechanism ?? '-'}</Field>
          <Field label={t('fields.overseerCompetence')}>{s.overseerCompetence ?? '-'}</Field>
          <Field label={t('fields.overseerAuthority')}>{s.overseerAuthority ?? '-'}</Field>
          <Field label={t('fields.monitoringFrequency')}>{s.monitoringFrequency ?? '-'}</Field>
          <Field label={t('fields.deactivationProcedure')}>{s.deactivationProcedure ?? '-'}</Field>
          <Field label={t('fields.complaintChannel')}>{s.complaintChannel ?? '-'}</Field>
        </dl>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="ho-override"
            label={t('fields.overrideMechanism')}
            value={s.overrideMechanism ?? ''}
            onChange={(v) => set({ ...s, overrideMechanism: v })}
            multiline
          />
          <TextField
            id="ho-competence"
            label={t('fields.overseerCompetence')}
            value={s.overseerCompetence ?? ''}
            onChange={(v) => set({ ...s, overseerCompetence: v })}
            multiline
          />
          <TextField
            id="ho-authority"
            label={t('fields.overseerAuthority')}
            value={s.overseerAuthority ?? ''}
            onChange={(v) => set({ ...s, overseerAuthority: v })}
            multiline
          />
          <TextField
            id="ho-freq"
            label={t('fields.monitoringFrequency')}
            value={s.monitoringFrequency ?? ''}
            onChange={(v) => set({ ...s, monitoringFrequency: v })}
          />
          <TextField
            id="ho-deactivation"
            label={t('fields.deactivationProcedure')}
            value={s.deactivationProcedure ?? ''}
            onChange={(v) => set({ ...s, deactivationProcedure: v })}
            multiline
          />
          <TextField
            id="ho-complaint"
            label={t('fields.complaintChannel')}
            value={s.complaintChannel ?? ''}
            onChange={(v) => set({ ...s, complaintChannel: v })}
          />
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
