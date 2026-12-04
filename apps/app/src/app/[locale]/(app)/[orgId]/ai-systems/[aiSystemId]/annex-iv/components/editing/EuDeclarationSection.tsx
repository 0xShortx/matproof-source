'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { CheckboxField, TextField } from './fields';

interface EuDeclaration {
  declarationGenerated?: boolean;
  declarationS3Key?: string | null;
  signedBy?: string | null;
  signedAt?: string | null; // ISO date
  declarationText?: string;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: EuDeclaration | null;
  // §8 is gated on §1-§7 being non-empty. Hides the Edit button when not
  // all required sections are filled in. Service-side guard would be
  // cleaner but matches the plan §A.9.3 deviation.
  prerequisitesMet: boolean;
}

export function EuDeclarationSection({
  orgId,
  aiSystemId,
  locked,
  value,
  prerequisitesMet,
}: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: EuDeclaration = value ?? {};

  return (
    <SectionEditor<EuDeclaration>
      title={t('sections.euDeclaration.title')}
      article={t('sections.euDeclaration.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked || !prerequisitesMet}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={
        prerequisitesMet
          ? t('notYetPopulated')
          : t('sections.euDeclaration.lockedUntilPrerequisites')
      }
      getPayload={(s) => ({ euDeclaration: s })}
      renderView={(s) => (
        <div className="space-y-3 text-sm">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex h-2 w-2 rounded-full ${s.declarationGenerated ? 'bg-primary' : 'bg-muted-foreground'}`}
            />
            <span>
              {s.declarationGenerated
                ? t('sections.euDeclaration.fields.generated')
                : t('sections.euDeclaration.fields.notGenerated')}
            </span>
          </div>
          {s.signedBy && (
            <Field label={t('sections.euDeclaration.fields.signedBy')}>{s.signedBy}</Field>
          )}
          {s.signedAt && (
            <Field label={t('sections.euDeclaration.fields.signedAt')}>{s.signedAt}</Field>
          )}
          {s.declarationS3Key && (
            <Field label={t('sections.euDeclaration.fields.declarationS3Key')}>
              <span className="font-mono text-xs">{s.declarationS3Key}</span>
            </Field>
          )}
          {s.declarationText && (
            <Field label={t('sections.euDeclaration.fields.declarationText')}>
              <div className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 font-mono text-xs">
                {s.declarationText}
              </div>
            </Field>
          )}
        </div>
      )}
      renderForm={(s, set) => (
        <div className="space-y-4">
          <CheckboxField
            id="ed-declarationGenerated"
            label={t('sections.euDeclaration.fields.declarationGenerated')}
            checked={!!s.declarationGenerated}
            onChange={(v) => set({ ...s, declarationGenerated: v })}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              id="ed-signedBy"
              label={t('sections.euDeclaration.fields.signedBy')}
              value={s.signedBy ?? ''}
              onChange={(v) => set({ ...s, signedBy: v || null })}
            />
            <TextField
              id="ed-signedAt"
              label={t('sections.euDeclaration.fields.signedAt')}
              value={s.signedAt ?? ''}
              onChange={(v) => set({ ...s, signedAt: v || null })}
              placeholder="2026-05-27"
            />
            <div className="sm:col-span-2">
              <TextField
                id="ed-declarationS3Key"
                label={t('sections.euDeclaration.fields.declarationS3Key')}
                value={s.declarationS3Key ?? ''}
                onChange={(v) => set({ ...s, declarationS3Key: v || null })}
                placeholder="annex-iv/declarations/…"
              />
            </div>
            <div className="sm:col-span-2">
              <TextField
                id="ed-declarationText"
                label={t('sections.euDeclaration.fields.declarationText')}
                value={s.declarationText ?? ''}
                onChange={(v) => set({ ...s, declarationText: v })}
                multiline
              />
            </div>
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
      <dd className="mt-1 whitespace-pre-wrap">{children}</dd>
    </div>
  );
}
