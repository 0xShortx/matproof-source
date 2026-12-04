'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ArrayField, ChipArrayField, SelectField, TextField } from './fields';

type Likelihood = 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain';
type Severity = 'negligible' | 'minor' | 'moderate' | 'major' | 'catastrophic';

interface IdentifiedRisk {
  description: string;
  likelihood?: Likelihood;
  severity?: Severity;
  mitigationMeasures?: string[];
  residualRisk?: string | null;
}

interface RiskManagement {
  riskAssessmentProcess?: string;
  identifiedRisks?: IdentifiedRisk[];
  testingProcedures?: string;
  riskAcceptanceCriteria?: string;
}

const LIKELIHOOD_OPTS = [
  { value: 'rare' as const, label: 'Rare' },
  { value: 'unlikely' as const, label: 'Unlikely' },
  { value: 'possible' as const, label: 'Possible' },
  { value: 'likely' as const, label: 'Likely' },
  { value: 'almost_certain' as const, label: 'Almost certain' },
];

const SEVERITY_OPTS = [
  { value: 'negligible' as const, label: 'Negligible' },
  { value: 'minor' as const, label: 'Minor' },
  { value: 'moderate' as const, label: 'Moderate' },
  { value: 'major' as const, label: 'Major' },
  { value: 'catastrophic' as const, label: 'Catastrophic' },
];

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: RiskManagement | null;
}

export function RiskManagementSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: RiskManagement = value ?? {};

  return (
    <SectionEditor<RiskManagement>
      title={t('sections.riskManagement.title')}
      article={t('sections.riskManagement.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ riskManagement: s })}
      renderView={(s) => (
        <div className="space-y-4 text-sm">
          {(['riskAssessmentProcess', 'testingProcedures', 'riskAcceptanceCriteria'] as const).map((k) =>
            s[k] ? (
              <Field key={k} label={t(`sections.riskManagement.fields.${k}`)}>
                {s[k]}
              </Field>
            ) : null,
          )}
          {(s.identifiedRisks?.length ?? 0) > 0 && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('sections.riskManagement.fields.identifiedRisks')}
              </dt>
              <ul className="mt-1 space-y-3">
                {s.identifiedRisks!.map((r, i) => (
                  <li key={i} className="rounded-md border p-3">
                    <p className="font-medium">{r.description}</p>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      {r.likelihood && <span>L: {r.likelihood}</span>}
                      {r.severity && <span>S: {r.severity}</span>}
                    </div>
                    {(r.mitigationMeasures?.length ?? 0) > 0 && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('sections.riskManagement.riskFields.mitigation')}:{' '}
                        {r.mitigationMeasures!.join(', ')}
                      </p>
                    )}
                    {r.residualRisk && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('sections.riskManagement.riskFields.residualRisk')}: {r.residualRisk}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="space-y-4">
          {(['riskAssessmentProcess', 'testingProcedures', 'riskAcceptanceCriteria'] as const).map((k) => (
            <TextField
              key={k}
              id={`rm-${k}`}
              label={t(`sections.riskManagement.fields.${k}`)}
              value={s[k] ?? ''}
              onChange={(v) => set({ ...s, [k]: v })}
              multiline
            />
          ))}
          <ArrayField<IdentifiedRisk>
            label={t('sections.riskManagement.fields.identifiedRisks')}
            rows={s.identifiedRisks ?? []}
            setRows={(rows) => set({ ...s, identifiedRisks: rows })}
            newRow={() => ({
              description: '',
              likelihood: 'possible',
              severity: 'moderate',
              mitigationMeasures: [],
              residualRisk: null,
            })}
            rowLabel={(i) => t('sections.riskManagement.riskRow', { index: i + 1 })}
            removeLabel={t('editing.remove')}
            addLabel={t('sections.riskManagement.addRisk')}
            emptyText={t('sections.riskManagement.noRisks')}
            renderRow={(row, update, i) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <TextField
                    id={`rm-risk-${i}-desc`}
                    label={t('sections.riskManagement.riskFields.description')}
                    value={row.description}
                    onChange={(v) => update({ description: v })}
                    multiline
                  />
                </div>
                <SelectField
                  id={`rm-risk-${i}-likelihood`}
                  label={t('sections.riskManagement.riskFields.likelihood')}
                  value={row.likelihood ?? 'possible'}
                  options={LIKELIHOOD_OPTS}
                  onChange={(v) => update({ likelihood: v })}
                />
                <SelectField
                  id={`rm-risk-${i}-severity`}
                  label={t('sections.riskManagement.riskFields.severity')}
                  value={row.severity ?? 'moderate'}
                  options={SEVERITY_OPTS}
                  onChange={(v) => update({ severity: v })}
                />
                <div className="sm:col-span-2">
                  <ChipArrayField
                    id={`rm-risk-${i}-mitigation`}
                    label={t('sections.riskManagement.riskFields.mitigation')}
                    value={row.mitigationMeasures ?? []}
                    onChange={(v) => update({ mitigationMeasures: v })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <TextField
                    id={`rm-risk-${i}-residual`}
                    label={t('sections.riskManagement.riskFields.residualRisk')}
                    value={row.residualRisk ?? ''}
                    onChange={(v) => update({ residualRisk: v || null })}
                    multiline
                  />
                </div>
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
