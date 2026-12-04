'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ChipArrayField, SelectField, TextField } from './fields';

type Likelihood = 'rare' | 'unlikely' | 'possible' | 'likely' | 'almost_certain';
type Severity = 'negligible' | 'minor' | 'moderate' | 'major' | 'catastrophic';
type Reversibility = 'fully_reversible' | 'partially_reversible' | 'irreversible';
type Scale = 'individual' | 'group' | 'community' | 'societal';

interface RiskRow {
  euCharterArticle?: string;
  riskDescription?: string;
  likelihood?: Likelihood;
  severity?: Severity;
  reversibility?: Reversibility;
  scale?: Scale;
  affectedSubgroups?: string[];
}

const LIKELIHOOD_OPTIONS = [
  { value: 'rare' as const, label: 'Rare' },
  { value: 'unlikely' as const, label: 'Unlikely' },
  { value: 'possible' as const, label: 'Possible' },
  { value: 'likely' as const, label: 'Likely' },
  { value: 'almost_certain' as const, label: 'Almost certain' },
];
const SEVERITY_OPTIONS = [
  { value: 'negligible' as const, label: 'Negligible' },
  { value: 'minor' as const, label: 'Minor' },
  { value: 'moderate' as const, label: 'Moderate' },
  { value: 'major' as const, label: 'Major' },
  { value: 'catastrophic' as const, label: 'Catastrophic' },
];
const REVERSIBILITY_OPTIONS = [
  { value: 'fully_reversible' as const, label: 'Fully reversible' },
  { value: 'partially_reversible' as const, label: 'Partially reversible' },
  { value: 'irreversible' as const, label: 'Irreversible' },
];
const SCALE_OPTIONS = [
  { value: 'individual' as const, label: 'Individual' },
  { value: 'group' as const, label: 'Group' },
  { value: 'community' as const, label: 'Community' },
  { value: 'societal' as const, label: 'Societal' },
];

interface Props {
  orgId: string;
  friaId: string;
  locked: boolean;
  value: RiskRow[] | null;
}

export function RiskEvaluationSection({ orgId, friaId, locked, value }: Props) {
  const t = useTranslations('aiSystems.fria');
  const initial: RiskRow[] = Array.isArray(value) ? value : [];

  return (
    <SectionEditor<RiskRow[]>
      title={t('sections.riskEvaluation')}
      article={t('sections.riskEvaluationArticle')}
      orgId={orgId}
      friaId={friaId}
      locked={locked}
      initial={initial}
      empty={initial.length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ riskEvaluation: s })}
      renderView={(s) => (
        <ul className="space-y-4">
          {s.map((r, i) => (
            <li key={i} className="rounded-md border p-3">
              <div className="text-sm font-semibold">{r.euCharterArticle ?? '—'}</div>
              <p className="mt-1 text-sm text-muted-foreground">{r.riskDescription}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {r.likelihood && <Chip label={t('fields.likelihood')} value={r.likelihood} />}
                {r.severity && <Chip label={t('fields.severity')} value={r.severity} />}
                {r.reversibility && (
                  <Chip label={t('fields.reversibility')} value={r.reversibility} />
                )}
                {r.scale && <Chip label={t('fields.scale')} value={r.scale} />}
              </div>
              {Array.isArray(r.affectedSubgroups) && r.affectedSubgroups.length > 0 && (
                <p className="mt-2 text-xs text-muted-foreground">
                  {t('fields.affectedSubgroups')}: {r.affectedSubgroups.join(', ')}
                </p>
              )}
            </li>
          ))}
        </ul>
      )}
      renderForm={(s, set) => {
        const update = (i: number, patch: Partial<RiskRow>) =>
          set(s.map((row, j) => (j === i ? { ...row, ...patch } : row)));
        const remove = (i: number) => set(s.filter((_, j) => j !== i));
        const add = () =>
          set([
            ...s,
            {
              euCharterArticle: '',
              riskDescription: '',
              likelihood: 'possible',
              severity: 'moderate',
              reversibility: 'partially_reversible',
              scale: 'individual',
              affectedSubgroups: [],
            },
          ]);
        return (
          <div className="space-y-4">
            {s.length === 0 && (
              <p className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">
                No risks added. Click "Add risk row" to start.
              </p>
            )}
            {s.map((row, i) => (
              <div key={i} className="rounded-md border p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Risk #{i + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(i)}
                    className="text-xs text-destructive hover:underline"
                  >
                    Remove
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <TextField
                    id={`re-${i}-charter`}
                    label={t('fields.euCharterArticle')}
                    value={row.euCharterArticle ?? ''}
                    onChange={(v) => update(i, { euCharterArticle: v })}
                    placeholder="Art. 21 — Non-discrimination"
                  />
                  <TextField
                    id={`re-${i}-desc`}
                    label={t('fields.riskDescription')}
                    value={row.riskDescription ?? ''}
                    onChange={(v) => update(i, { riskDescription: v })}
                    multiline
                  />
                  <SelectField
                    id={`re-${i}-likelihood`}
                    label={t('fields.likelihood')}
                    value={row.likelihood ?? 'possible'}
                    options={LIKELIHOOD_OPTIONS}
                    onChange={(v) => update(i, { likelihood: v })}
                  />
                  <SelectField
                    id={`re-${i}-severity`}
                    label={t('fields.severity')}
                    value={row.severity ?? 'moderate'}
                    options={SEVERITY_OPTIONS}
                    onChange={(v) => update(i, { severity: v })}
                  />
                  <SelectField
                    id={`re-${i}-reversibility`}
                    label={t('fields.reversibility')}
                    value={row.reversibility ?? 'partially_reversible'}
                    options={REVERSIBILITY_OPTIONS}
                    onChange={(v) => update(i, { reversibility: v })}
                  />
                  <SelectField
                    id={`re-${i}-scale`}
                    label={t('fields.scale')}
                    value={row.scale ?? 'individual'}
                    options={SCALE_OPTIONS}
                    onChange={(v) => update(i, { scale: v })}
                  />
                  <div className="sm:col-span-2">
                    <ChipArrayField
                      id={`re-${i}-subgroups`}
                      label={t('fields.affectedSubgroups')}
                      value={row.affectedSubgroups ?? []}
                      onChange={(v) => update(i, { affectedSubgroups: v })}
                    />
                  </div>
                </div>
              </div>
            ))}
            <div>
              <button
                type="button"
                onClick={add}
                className="rounded-md border bg-background px-3 py-1.5 text-sm font-medium hover:bg-muted"
              >
                + Add risk row
              </button>
            </div>
          </div>
        );
      }}
    />
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
      <span className="font-medium text-foreground">{label}:</span>
      <span className="ml-1 capitalize">{String(value).replace(/_/g, ' ')}</span>
    </span>
  );
}
