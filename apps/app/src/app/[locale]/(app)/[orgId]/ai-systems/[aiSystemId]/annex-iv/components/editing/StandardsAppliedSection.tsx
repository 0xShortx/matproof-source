'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ArrayField, ChipArrayField, TextField } from './fields';

interface HarmonisedStandard {
  reference: string;
  title?: string | null;
  appliedSections?: string[];
}

interface StandardsApplied {
  harmonisedStandards?: HarmonisedStandard[];
  commonSpecifications?: string[];
  alternativeSolutions?: string | null;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: StandardsApplied | null;
}

export function StandardsAppliedSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: StandardsApplied = value ?? {};

  return (
    <SectionEditor<StandardsApplied>
      title={t('sections.standardsApplied.title')}
      article={t('sections.standardsApplied.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ standardsApplied: s })}
      renderView={(s) => (
        <div className="space-y-4 text-sm">
          {(s.harmonisedStandards?.length ?? 0) > 0 && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('sections.standardsApplied.fields.harmonisedStandards')}
              </dt>
              <ul className="mt-1 space-y-1">
                {s.harmonisedStandards!.map((hs, i) => (
                  <li key={i}>
                    <span className="font-mono font-medium">{hs.reference}</span>
                    {hs.title && <span> — {hs.title}</span>}
                    {(hs.appliedSections?.length ?? 0) > 0 && (
                      <span className="text-muted-foreground"> [{hs.appliedSections!.join(', ')}]</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(s.commonSpecifications?.length ?? 0) > 0 && (
            <Field label={t('sections.standardsApplied.fields.commonSpecifications')}>
              {s.commonSpecifications!.join(', ')}
            </Field>
          )}
          {s.alternativeSolutions && (
            <Field label={t('sections.standardsApplied.fields.alternativeSolutions')}>
              {s.alternativeSolutions}
            </Field>
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="space-y-4">
          <ArrayField<HarmonisedStandard>
            label={t('sections.standardsApplied.fields.harmonisedStandards')}
            rows={s.harmonisedStandards ?? []}
            setRows={(rows) => set({ ...s, harmonisedStandards: rows })}
            newRow={() => ({ reference: '', title: null, appliedSections: [] })}
            rowLabel={(i) => t('sections.standardsApplied.standardRow', { index: i + 1 })}
            removeLabel={t('editing.remove')}
            addLabel={t('sections.standardsApplied.addStandard')}
            emptyText={t('sections.standardsApplied.noStandards')}
            renderRow={(row, update, i) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField
                  id={`sa-std-${i}-reference`}
                  label={t('sections.standardsApplied.standardFields.reference')}
                  value={row.reference}
                  onChange={(v) => update({ reference: v })}
                  placeholder="ISO/IEC 23894:2023"
                />
                <TextField
                  id={`sa-std-${i}-title`}
                  label={t('sections.standardsApplied.standardFields.title')}
                  value={row.title ?? ''}
                  onChange={(v) => update({ title: v || null })}
                />
                <div className="sm:col-span-2">
                  <ChipArrayField
                    id={`sa-std-${i}-applied`}
                    label={t('sections.standardsApplied.standardFields.appliedSections')}
                    value={row.appliedSections ?? []}
                    onChange={(v) => update({ appliedSections: v })}
                  />
                </div>
              </div>
            )}
          />
          <ChipArrayField
            id="sa-commonSpecifications"
            label={t('sections.standardsApplied.fields.commonSpecifications')}
            value={s.commonSpecifications ?? []}
            onChange={(v) => set({ ...s, commonSpecifications: v })}
          />
          <TextField
            id="sa-alternativeSolutions"
            label={t('sections.standardsApplied.fields.alternativeSolutions')}
            value={s.alternativeSolutions ?? ''}
            onChange={(v) => set({ ...s, alternativeSolutions: v || null })}
            multiline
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
