'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@matproof/ui';
import { VerdictBadge, type ModificationVerdict } from './VerdictBadge';

export interface ChangeLedgerEntry {
  id: string;
  changeType: string;
  verdict: ModificationVerdict;
  rationale: string | null;
  triggeredBy: string[];
  changedFields: string[];
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  changedAt: string;
  reviewedAt: string | null;
  changedBy?: { user?: { name?: string | null; email?: string | null } } | null;
  reviewedBy?: { user?: { name?: string | null; email?: string | null } } | null;
}

interface Props {
  orgId: string;
  aiSystemId: string;
  entries: ChangeLedgerEntry[];
}

/**
 * changeType is a free string on the ledger by design (new kinds can be
 * recorded without a migration), so a translation key may not exist yet.
 * next-intl throws on a missing key, so guard rather than let an unrecognised
 * value take down the page.
 */
const KNOWN_CHANGE_TYPES = new Set([
  'created',
  'updated',
  'classification_changed',
  'model_version_changed',
  'training_data_changed',
  'performance_changed',
  'oversight_changed',
  'connector_sync',
  'deleted',
]);

function actorName(
  actor: ChangeLedgerEntry['changedBy'],
  systemLabel: string,
): string {
  return actor?.user?.name || actor?.user?.email || systemLabel;
}

export function ChangeLedgerList({ orgId, aiSystemId, entries }: Props) {
  const t = useTranslations('aiSystems.changes');
  const router = useRouter();
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  const [expanded, setExpanded] = useState<string | null>(null);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const review = async (entryId: string) => {
    setReviewing(entryId);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/ai-systems/${aiSystemId}/changes/${entryId}/review`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({}),
          credentials: 'include',
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setReviewing(null);
    }
  };

  if (entries.length === 0) {
    return (
      <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        {t('empty')}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-4 py-2 text-xs text-destructive">
          {error}
        </p>
      )}

      {entries.map((entry) => {
        const isOpen = expanded === entry.id;
        const needsSignOff =
          !entry.reviewedAt &&
          (entry.verdict === 'substantial' || entry.verdict === 'needs_review');

        return (
          <article key={entry.id} className="rounded-lg border">
            <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <VerdictBadge verdict={entry.verdict} />
                  <span className="text-sm font-medium">
                    {KNOWN_CHANGE_TYPES.has(entry.changeType)
                      ? t(`changeType.${entry.changeType}`)
                      : entry.changeType}
                  </span>
                  {entry.reviewedAt && (
                    <span className="text-xs text-muted-foreground">
                      ✓ {t('reviewedBy', {
                        name: actorName(entry.reviewedBy, t('systemActor')),
                      })}
                    </span>
                  )}
                </div>

                {entry.rationale && (
                  <p className="text-sm text-muted-foreground">{entry.rationale}</p>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                  <span>{new Date(entry.changedAt).toLocaleString()}</span>
                  <span>·</span>
                  <span>{actorName(entry.changedBy, t('systemActor'))}</span>
                  {entry.changedFields.length > 0 && (
                    <>
                      <span>·</span>
                      <span className="font-mono">
                        {entry.changedFields.join(', ')}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {(entry.before || entry.after) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setExpanded(isOpen ? null : entry.id)}
                  >
                    {isOpen ? t('hideDiff') : t('showDiff')}
                  </Button>
                )}
                {needsSignOff && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={reviewing === entry.id}
                    onClick={() => review(entry.id)}
                  >
                    {reviewing === entry.id ? t('reviewing') : t('markReviewed')}
                  </Button>
                )}
              </div>
            </div>

            {isOpen && (
              <div className="border-t bg-muted/30 p-4">
                <dl className="space-y-2 text-xs">
                  {entry.changedFields.map((field) => (
                    <div key={field} className="grid gap-1 sm:grid-cols-[10rem_1fr]">
                      <dt className="font-mono text-muted-foreground">{field}</dt>
                      <dd className="flex flex-wrap items-center gap-2 font-mono">
                        <span className="rounded bg-destructive/10 px-1.5 py-0.5 text-destructive">
                          {formatValue(entry.before?.[field])}
                        </span>
                        <span className="text-muted-foreground">→</span>
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-primary">
                          {formatValue(entry.after?.[field])}
                        </span>
                      </dd>
                    </div>
                  ))}
                </dl>
                {entry.triggeredBy.length > 0 && (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {t('rulesFired')}:{' '}
                    <span className="font-mono">{entry.triggeredBy.join(', ')}</span>
                  </p>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}
