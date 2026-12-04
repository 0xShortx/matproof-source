'use client';

import { useTranslations } from 'next-intl';
import { SectionEditor } from './section-editor';
import { ArrayField, TextField } from './fields';

interface ChangeEntry {
  date: string;
  version: string;
  description: string;
  impactAssessment?: string | null;
  approvedBy?: string | null;
}

interface ChangesMade {
  changeLog?: ChangeEntry[];
  changeManagementProcedure?: string;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  locked: boolean;
  value: ChangesMade | null;
}

export function ChangesMadeSection({ orgId, aiSystemId, locked, value }: Props) {
  const t = useTranslations('aiSystems.annexIv');
  const initial: ChangesMade = value ?? {};

  return (
    <SectionEditor<ChangesMade>
      title={t('sections.changesMade.title')}
      article={t('sections.changesMade.article')}
      orgId={orgId}
      aiSystemId={aiSystemId}
      locked={locked}
      initial={initial}
      empty={!value || Object.keys(value).length === 0}
      emptyText={t('notYetPopulated')}
      getPayload={(s) => ({ changesMade: s })}
      renderView={(s) => (
        <div className="space-y-4 text-sm">
          {s.changeManagementProcedure && (
            <Field label={t('sections.changesMade.fields.changeManagementProcedure')}>
              {s.changeManagementProcedure}
            </Field>
          )}
          {(s.changeLog?.length ?? 0) > 0 && (
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                {t('sections.changesMade.fields.changeLog')}
              </dt>
              <ul className="mt-1 space-y-2">
                {s.changeLog!.map((c, i) => (
                  <li key={i} className="rounded-md border p-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-mono">{c.date}</span>
                      <span>·</span>
                      <span className="font-medium text-foreground">v{c.version}</span>
                      {c.approvedBy && <><span>·</span><span>{c.approvedBy}</span></>}
                    </div>
                    <p className="mt-1">{c.description}</p>
                    {c.impactAssessment && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t('sections.changesMade.changeFields.impactAssessment')}: {c.impactAssessment}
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
          <TextField
            id="cm-procedure"
            label={t('sections.changesMade.fields.changeManagementProcedure')}
            value={s.changeManagementProcedure ?? ''}
            onChange={(v) => set({ ...s, changeManagementProcedure: v })}
            multiline
          />
          <ArrayField<ChangeEntry>
            label={t('sections.changesMade.fields.changeLog')}
            rows={s.changeLog ?? []}
            setRows={(rows) => set({ ...s, changeLog: rows })}
            newRow={() => ({
              date: new Date().toISOString().slice(0, 10),
              version: '',
              description: '',
              impactAssessment: null,
              approvedBy: null,
            })}
            rowLabel={(i) => t('sections.changesMade.changeRow', { index: i + 1 })}
            removeLabel={t('editing.remove')}
            addLabel={t('sections.changesMade.addChange')}
            emptyText={t('sections.changesMade.noChanges')}
            renderRow={(row, update, i) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <TextField
                  id={`cm-change-${i}-date`}
                  label={t('sections.changesMade.changeFields.date')}
                  value={row.date}
                  onChange={(v) => update({ date: v })}
                  placeholder="2026-05-27"
                />
                <TextField
                  id={`cm-change-${i}-version`}
                  label={t('sections.changesMade.changeFields.version')}
                  value={row.version}
                  onChange={(v) => update({ version: v })}
                  placeholder="1.2.0"
                />
                <div className="sm:col-span-2">
                  <TextField
                    id={`cm-change-${i}-desc`}
                    label={t('sections.changesMade.changeFields.description')}
                    value={row.description}
                    onChange={(v) => update({ description: v })}
                    multiline
                  />
                </div>
                <TextField
                  id={`cm-change-${i}-impact`}
                  label={t('sections.changesMade.changeFields.impactAssessment')}
                  value={row.impactAssessment ?? ''}
                  onChange={(v) => update({ impactAssessment: v || null })}
                  multiline
                />
                <TextField
                  id={`cm-change-${i}-approver`}
                  label={t('sections.changesMade.changeFields.approvedBy')}
                  value={row.approvedBy ?? ''}
                  onChange={(v) => update({ approvedBy: v || null })}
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
