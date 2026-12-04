'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ChipArrayField, TextField } from './fields';

interface GeneralDescription {
  intendedPurpose?: string;
  providerName?: string;
  providerAddress?: string;
  systemVersion?: string;
  softwareInteractions?: string;
  hardwareDependencies?: string;
  userInterfaces?: string;
  marketingMaterials?: string[];
  formsPlacedOnMarket?: string[];
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: GeneralDescription | null;
}

export function GeneralDescriptionSection({
  orgId,
  aiSystemId,
  locked,
  value,
}: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: GeneralDescription = value ?? {};

  return (
    <SectionEditor<GeneralDescription>
      title={t('sections.generalDescription.title')}
      article={t('sections.generalDescription.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ generalDescription: s })}
      renderView={(s) => (
        <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <Field label={t('sections.generalDescription.fields.intendedPurpose')}>
            {s.intendedPurpose ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.providerName')}>
            {s.providerName ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.providerAddress')}>
            {s.providerAddress ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.systemVersion')}>
            {s.systemVersion ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.softwareInteractions')}>
            {s.softwareInteractions ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.hardwareDependencies')}>
            {s.hardwareDependencies ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.userInterfaces')}>
            {s.userInterfaces ?? '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.marketingMaterials')}>
            {(s.marketingMaterials ?? []).join(', ') || '-'}
          </Field>
          <Field label={t('sections.generalDescription.fields.formsPlacedOnMarket')}>
            {(s.formsPlacedOnMarket ?? []).join(', ') || '-'}
          </Field>
        </dl>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            id="gd-intendedPurpose"
            label={t('sections.generalDescription.fields.intendedPurpose')}
            value={s.intendedPurpose ?? ''}
            onChange={(v) => set({ ...s, intendedPurpose: v })}
            multiline
          />
          <TextField
            id="gd-providerName"
            label={t('sections.generalDescription.fields.providerName')}
            value={s.providerName ?? ''}
            onChange={(v) => set({ ...s, providerName: v })}
          />
          <TextField
            id="gd-providerAddress"
            label={t('sections.generalDescription.fields.providerAddress')}
            value={s.providerAddress ?? ''}
            onChange={(v) => set({ ...s, providerAddress: v })}
            multiline
          />
          <TextField
            id="gd-systemVersion"
            label={t('sections.generalDescription.fields.systemVersion')}
            value={s.systemVersion ?? ''}
            onChange={(v) => set({ ...s, systemVersion: v })}
          />
          <div className="sm:col-span-2">
            <TextField
              id="gd-softwareInteractions"
              label={t('sections.generalDescription.fields.softwareInteractions')}
              value={s.softwareInteractions ?? ''}
              onChange={(v) => set({ ...s, softwareInteractions: v })}
              multiline
            />
          </div>
          <TextField
            id="gd-hardwareDependencies"
            label={t('sections.generalDescription.fields.hardwareDependencies')}
            value={s.hardwareDependencies ?? ''}
            onChange={(v) => set({ ...s, hardwareDependencies: v })}
            multiline
          />
          <TextField
            id="gd-userInterfaces"
            label={t('sections.generalDescription.fields.userInterfaces')}
            value={s.userInterfaces ?? ''}
            onChange={(v) => set({ ...s, userInterfaces: v })}
            multiline
          />
          <ChipArrayField
            id="gd-marketingMaterials"
            label={t('sections.generalDescription.fields.marketingMaterials')}
            value={s.marketingMaterials ?? []}
            onChange={(v) => set({ ...s, marketingMaterials: v })}
          />
          <ChipArrayField
            id="gd-formsPlacedOnMarket"
            label={t('sections.generalDescription.fields.formsPlacedOnMarket')}
            value={s.formsPlacedOnMarket ?? []}
            onChange={(v) => set({ ...s, formsPlacedOnMarket: v })}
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
      <dd className="mt-1 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}
