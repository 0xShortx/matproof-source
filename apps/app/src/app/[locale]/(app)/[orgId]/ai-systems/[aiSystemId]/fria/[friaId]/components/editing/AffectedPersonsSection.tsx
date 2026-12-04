'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { CheckboxField, ChipArrayField, TextField } from './fields';

interface VulnerablePopulations {
  children?: boolean;
  elderly?: boolean;
  personsWithDisabilities?: boolean;
  socioeconomicallyDisadvantaged?: boolean;
  ethnicMinorities?: boolean;
  other?: string[];
}

interface AffectedPersons {
  categories?: string[];
  estimatedScale?: string;
  vulnerablePopulations?: VulnerablePopulations;
  geographicScope?: string[];
}

interface Props {
  orgId: string;
  friaId: string;
  locked: boolean;
  value: AffectedPersons | null;
}

const VULN_KEYS: Array<keyof Omit<VulnerablePopulations, 'other'>> = [
  'children',
  'elderly',
  'personsWithDisabilities',
  'socioeconomicallyDisadvantaged',
  'ethnicMinorities',
];

function vulnLabel(k: keyof Omit<VulnerablePopulations, 'other'>): string {
  switch (k) {
    case 'children':
      return 'Children';
    case 'elderly':
      return 'Elderly';
    case 'personsWithDisabilities':
      return 'Persons with disabilities';
    case 'socioeconomicallyDisadvantaged':
      return 'Socio-economically disadvantaged';
    case 'ethnicMinorities':
      return 'Ethnic minorities';
  }
}

export function AffectedPersonsSection({ orgId, friaId, locked, value }: Props) {
  const t = useTranslations('aiSystems.fria');
  const initial: AffectedPersons = value ?? {
    categories: [],
    estimatedScale: '',
    vulnerablePopulations: {
      children: false,
      elderly: false,
      personsWithDisabilities: false,
      socioeconomicallyDisadvantaged: false,
      ethnicMinorities: false,
      other: [],
    },
    geographicScope: [],
  };

  return (
    <SectionEditor<AffectedPersons>
      title={t('sections.affectedPersons')}
      article={t('sections.affectedPersonsArticle')}
      orgId={orgId}
      friaId={friaId}
      locked={locked}
      initial={initial}
      empty={!value}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ affectedPersons: s })}
      renderView={(s) => (
        <div className="space-y-4">
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('fields.categories')}
              </dt>
              <dd className="mt-1">{joinArray(s.categories) ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('fields.estimatedScale')}
              </dt>
              <dd className="mt-1">{s.estimatedScale ?? '-'}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('fields.geographicScope')}
              </dt>
              <dd className="mt-1">{joinArray(s.geographicScope) ?? '-'}</dd>
            </div>
          </dl>
          {s.vulnerablePopulations && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('fields.vulnerablePopulations')}
              </h4>
              <VulnerablePopulationsView pops={s.vulnerablePopulations} />
            </div>
          )}
        </div>
      )}
      renderForm={(s, set) => {
        const vp = s.vulnerablePopulations ?? {};
        const setVp = (k: keyof VulnerablePopulations, v: any) =>
          set({ ...s, vulnerablePopulations: { ...vp, [k]: v } });
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ChipArrayField
                id="ap-categories"
                label={t('fields.categories')}
                value={s.categories ?? []}
                onChange={(v) => set({ ...s, categories: v })}
              />
              <TextField
                id="ap-scale"
                label={t('fields.estimatedScale')}
                value={s.estimatedScale ?? ''}
                onChange={(v) => set({ ...s, estimatedScale: v })}
              />
              <ChipArrayField
                id="ap-geo"
                label={t('fields.geographicScope')}
                value={s.geographicScope ?? []}
                onChange={(v) => set({ ...s, geographicScope: v })}
              />
            </div>

            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t('fields.vulnerablePopulations')}
              </h4>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {VULN_KEYS.map((k) => (
                  <CheckboxField
                    key={k}
                    id={`ap-vuln-${k}`}
                    label={vulnLabel(k)}
                    checked={!!vp[k]}
                    onChange={(v) => setVp(k, v)}
                  />
                ))}
              </div>
              <div className="mt-3">
                <ChipArrayField
                  id="ap-vuln-other"
                  label="Other vulnerable groups"
                  value={(vp.other as string[]) ?? []}
                  onChange={(v) => setVp('other', v)}
                />
              </div>
            </div>
          </div>
        );
      }}
    />
  );
}

function VulnerablePopulationsView({ pops }: { pops: VulnerablePopulations }) {
  const flagged = Object.entries(pops).filter(
    ([k, v]) => k !== 'other' && v === true,
  );
  const other = Array.isArray(pops.other) ? pops.other : [];
  if (flagged.length === 0 && other.length === 0) {
    return <p className="text-sm text-muted-foreground">-</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {flagged.map(([k]) => (
        <span
          key={k}
          className="inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive"
        >
          {vulnLabel(k as any)}
        </span>
      ))}
      {(other as string[]).map((o, i) => (
        <span
          key={`other-${i}`}
          className="inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 text-xs text-destructive"
        >
          {o}
        </span>
      ))}
    </div>
  );
}

function joinArray(v: unknown): string | undefined {
  if (Array.isArray(v) && v.length > 0) return v.join(', ');
  return undefined;
}
