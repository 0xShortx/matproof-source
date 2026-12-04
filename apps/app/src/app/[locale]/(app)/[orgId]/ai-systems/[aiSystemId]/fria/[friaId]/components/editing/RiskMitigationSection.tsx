'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ChipArrayField } from './fields';

interface RiskMitigation {
  biasTestingThresholds?: string[];
  technicalSafeguards?: string[];
  organizationalSafeguards?: string[];
  redressMechanisms?: string[];
}

interface Props {
  orgId: string;
  friaId: string;
  locked: boolean;
  value: RiskMitigation | null;
}

export function RiskMitigationSection({ orgId, friaId, locked, value }: Props) {
  const t = useTranslations('aiSystems.fria');
  const initial: RiskMitigation = value ?? {
    biasTestingThresholds: [],
    technicalSafeguards: [],
    organizationalSafeguards: [],
    redressMechanisms: [],
  };

  return (
    <SectionEditor<RiskMitigation>
      title={t('sections.riskMitigation')}
      article={t('sections.riskMitigationArticle')}
      orgId={orgId}
      friaId={friaId}
      locked={locked}
      initial={initial}
      empty={!value}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ riskMitigation: s })}
      renderView={(s) => (
        <div className="space-y-3 text-sm">
          <BulletList label={t('fields.biasTestingThresholds')} items={s.biasTestingThresholds} />
          <BulletList label={t('fields.technicalSafeguards')} items={s.technicalSafeguards} />
          <BulletList
            label={t('fields.organizationalSafeguards')}
            items={s.organizationalSafeguards}
          />
          <BulletList label={t('fields.redressMechanisms')} items={s.redressMechanisms} />
        </div>
      )}
      renderForm={(s, set) => (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <ChipArrayField
            id="rm-bias"
            label={t('fields.biasTestingThresholds')}
            value={s.biasTestingThresholds ?? []}
            onChange={(v) => set({ ...s, biasTestingThresholds: v })}
          />
          <ChipArrayField
            id="rm-tech"
            label={t('fields.technicalSafeguards')}
            value={s.technicalSafeguards ?? []}
            onChange={(v) => set({ ...s, technicalSafeguards: v })}
          />
          <ChipArrayField
            id="rm-org"
            label={t('fields.organizationalSafeguards')}
            value={s.organizationalSafeguards ?? []}
            onChange={(v) => set({ ...s, organizationalSafeguards: v })}
          />
          <ChipArrayField
            id="rm-redress"
            label={t('fields.redressMechanisms')}
            value={s.redressMechanisms ?? []}
            onChange={(v) => set({ ...s, redressMechanisms: v })}
          />
        </div>
      )}
    />
  );
}

function BulletList({ label, items }: { label: string; items: unknown }) {
  if (!Array.isArray(items) || items.length === 0) {
    return (
      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </h4>
        <p className="mt-1 text-sm text-muted-foreground">-</p>
      </div>
    );
  }
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </h4>
      <ul className="list-disc pl-5">
        {(items as unknown[]).map((it, i) => (
          <li key={i}>{String(it)}</li>
        ))}
      </ul>
    </div>
  );
}
