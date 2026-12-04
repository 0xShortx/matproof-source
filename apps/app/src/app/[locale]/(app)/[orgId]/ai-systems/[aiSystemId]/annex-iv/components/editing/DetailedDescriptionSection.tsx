'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ArrayField, TextField } from './fields';

interface ThirdPartyTool {
  name: string;
  version?: string | null;
  purpose?: string | null;
}

interface DetailedDescription {
  developmentMethods?: string;
  systemArchitecture?: string;
  computationalResources?: string;
  dataSheets?: string;
  trainingMethodology?: string;
  validationMethodology?: string;
  testingMethodology?: string;
  cybersecurityMeasures?: string;
  thirdPartyTools?: ThirdPartyTool[];
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: DetailedDescription | null;
}

export function DetailedDescriptionSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: DetailedDescription = value ?? {};

  return (
    <SectionEditor<DetailedDescription>
      title={t('sections.detailedDescription.title')}
      article={t('sections.detailedDescription.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ detailedDescription: s })}
      renderView={(s) => (
        <div className="space-y-3 text-sm">
          {(['developmentMethods', 'systemArchitecture', 'computationalResources', 'dataSheets', 'trainingMethodology', 'validationMethodology', 'testingMethodology', 'cybersecurityMeasures'] as const).map((k) => (
            <Field key={k} label={t(`sections.detailedDescription.fields.${k}`)}>
              {s[k] ?? '-'}
            </Field>
          ))}
          {(s.thirdPartyTools?.length ?? 0) > 0 && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('sections.detailedDescription.fields.thirdPartyTools')}
              </dt>
              <ul className="mt-1 space-y-1">
                {s.thirdPartyTools!.map((tt, i) => (
                  <li key={i}>
                    <span className="font-medium">{tt.name}</span>
                    {tt.version && <span className="text-muted-foreground"> v{tt.version}</span>}
                    {tt.purpose && <span className="text-muted-foreground"> — {tt.purpose}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(['developmentMethods', 'systemArchitecture', 'computationalResources', 'dataSheets', 'trainingMethodology', 'validationMethodology', 'testingMethodology', 'cybersecurityMeasures'] as const).map((k) => (
              <TextField
                key={k}
                id={`dd-${k}`}
                label={t(`sections.detailedDescription.fields.${k}`)}
                value={s[k] ?? ''}
                onChange={(v) => set({ ...s, [k]: v })}
                multiline
              />
            ))}
          </div>
          <ArrayField<ThirdPartyTool>
            label={t('sections.detailedDescription.fields.thirdPartyTools')}
            rows={s.thirdPartyTools ?? []}
            setRows={(rows) => set({ ...s, thirdPartyTools: rows })}
            newRow={() => ({ name: '', version: null, purpose: null })}
            rowLabel={(i) => t('sections.detailedDescription.toolRow', { index: i + 1 })}
            removeLabel={t('editing.remove')}
            addLabel={t('sections.detailedDescription.addTool')}
            emptyText={t('sections.detailedDescription.noTools')}
            renderRow={(row, update, i) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <TextField
                  id={`dd-tool-${i}-name`}
                  label={t('sections.detailedDescription.toolFields.name')}
                  value={row.name}
                  onChange={(v) => update({ name: v })}
                />
                <TextField
                  id={`dd-tool-${i}-version`}
                  label={t('sections.detailedDescription.toolFields.version')}
                  value={row.version ?? ''}
                  onChange={(v) => update({ version: v || null })}
                />
                <TextField
                  id={`dd-tool-${i}-purpose`}
                  label={t('sections.detailedDescription.toolFields.purpose')}
                  value={row.purpose ?? ''}
                  onChange={(v) => update({ purpose: v || null })}
                />
              </div>
            )}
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
