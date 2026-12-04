'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

export type ProgrammeStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'needs_update'
  | 'archived';

export interface ResilienceProgramme {
  id: string;
  status: ProgrammeStatus;
  periodStart: string;
  periodEnd: string;
  scopeRunIds: string[] | null;
  lastTlptCompletedAt: string | null;
  nextTlptDueAt: string | null;
  llmDraftedAt: string | null;
  llmConfidence: number | null;
  triggerRunId: string | null;
  programmeGovernance: Record<string, unknown> | null;
  testInventory: Record<string, unknown> | null;
  tlptSummary: Record<string, unknown> | null;
  testerIndependence: Record<string, unknown> | null;
  executiveSummary: Record<string, unknown> | null;
  approvedBy: { user: { name: string | null } | null } | null;
}

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

/** Render a section's JSON as labelled key/value blocks. */
function SectionBody({ data }: { data: Record<string, unknown> | null }) {
  if (!data || Object.keys(data).length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Not yet generated. Use “Generate draft”.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      {Object.entries(data).map(([key, value]) => (
        <div key={key}>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {key.replace(/([A-Z])/g, ' $1').trim()}
          </p>
          <p className="whitespace-pre-wrap text-sm">
            {Array.isArray(value)
              ? value.map((v) => `• ${String(v)}`).join('\n')
              : typeof value === 'boolean'
                ? value
                  ? 'Yes'
                  : 'No'
                : String(value ?? '—')}
          </p>
        </div>
      ))}
    </div>
  );
}

const SECTIONS: Array<{
  key: keyof ResilienceProgramme;
  title: string;
  article: string;
}> = [
  { key: 'programmeGovernance', title: 'Programme Governance', article: 'Art. 24' },
  { key: 'testInventory', title: 'Test Inventory', article: 'Art. 25' },
  { key: 'tlptSummary', title: 'TLPT Summary', article: 'Art. 26' },
  { key: 'testerIndependence', title: 'Tester Independence', article: 'Art. 27' },
  { key: 'executiveSummary', title: 'Executive Summary', article: 'Overview' },
];

export function ProgrammeDetailClient({
  orgId,
  programme,
}: {
  orgId: string;
  programme: ResilienceProgramme;
}) {
  const router = useRouter();
  const [isGenerating, setIsGenerating] = useState(Boolean(programme.triggerRunId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const call = useCallback(
    async (path: string, method: 'POST' = 'POST'): Promise<Response> => {
      return fetch(`${apiBase}/v1/resilience-testing-programmes/${path}`, {
        method,
        headers: { 'X-Organization-Id': orgId },
        credentials: 'include',
      });
    },
    [orgId],
  );

  // Poll run-status while a generation is in flight; refresh the page when done.
  useEffect(() => {
    if (!isGenerating) return;
    pollRef.current = setInterval(async () => {
      try {
        const res = await fetch(
          `${apiBase}/v1/resilience-testing-programmes/${programme.id}/run-status`,
          { headers: { 'X-Organization-Id': orgId }, credentials: 'include' },
        );
        const status = (await res.json()) as { isCompleted: boolean };
        if (status.isCompleted) {
          setIsGenerating(false);
          if (pollRef.current) clearInterval(pollRef.current);
          router.refresh();
        }
      } catch {
        /* keep polling */
      }
    }, 4000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isGenerating, programme.id, orgId, router]);

  const generate = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await call(`${programme.id}/generate`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      setIsGenerating(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start generation');
    } finally {
      setBusy(false);
    }
  };

  const transition = async (action: string) => {
    setError(null);
    setBusy(true);
    try {
      const res = await call(`${programme.id}/${action}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  const editable =
    programme.status === 'draft' || programme.status === 'needs_update';
  const scopeCount = programme.scopeRunIds?.length ?? 0;
  const tlptMissing = !programme.nextTlptDueAt;
  const dueSoon =
    programme.nextTlptDueAt &&
    new Date(programme.nextTlptDueAt).getTime() - Date.now() <
      90 * 24 * 60 * 60 * 1000;

  return (
    <div className="space-y-6">
      {/* Status + actions bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
        <div className="flex items-center gap-3 text-sm">
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
            {programme.status.replace(/_/g, ' ')}
          </span>
          <span className="text-muted-foreground">
            {scopeCount} test{scopeCount === 1 ? '' : 's'} in scope ·{' '}
            {new Date(programme.periodStart).toLocaleDateString()} –{' '}
            {new Date(programme.periodEnd).toLocaleDateString()}
          </span>
          {programme.llmConfidence != null && (
            <span className="text-muted-foreground">
              draft confidence {(programme.llmConfidence * 100).toFixed(0)}%
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {editable && (
            <button
              type="button"
              onClick={generate}
              disabled={busy || isGenerating}
              className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
            >
              {isGenerating
                ? 'Generating…'
                : programme.llmDraftedAt
                  ? 'Regenerate draft'
                  : 'Generate draft'}
            </button>
          )}
          {editable && programme.llmDraftedAt && (
            <button
              type="button"
              onClick={() => transition('submit-for-review')}
              disabled={busy}
              className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
            >
              Submit for review
            </button>
          )}
          {programme.status === 'in_review' && (
            <>
              <button
                type="button"
                onClick={() => transition('approve')}
                disabled={busy}
                className="inline-flex items-center rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
              >
                Approve
              </button>
              <button
                type="button"
                onClick={() => transition('mark-needs-update')}
                disabled={busy}
                className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
              >
                Send back
              </button>
            </>
          )}
          {programme.status === 'approved' && (
            <button
              type="button"
              onClick={() => transition('mark-needs-update')}
              disabled={busy}
              className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
            >
              Reopen
            </button>
          )}
        </div>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {/* TLPT cadence banner (Art. 26) */}
      <div
        className={`rounded-lg border p-4 text-sm ${
          tlptMissing
            ? 'border-destructive/40 bg-destructive/10'
            : dueSoon
              ? 'border-warning/40 bg-warning/10'
              : 'border-primary/30 bg-primary/5'
        }`}
      >
        <p className="font-medium">TLPT cadence (Art. 26)</p>
        {tlptMissing ? (
          <p className="mt-1 text-muted-foreground">
            No threat-led penetration test (TLPT) is recorded in this period. The
            ~3-year advanced-testing obligation is <strong>not yet evidenced</strong>.
            Mark a penetration test as TLPT on its report to populate this.
          </p>
        ) : (
          <p className="mt-1 text-muted-foreground">
            Last TLPT{' '}
            {programme.lastTlptCompletedAt
              ? new Date(programme.lastTlptCompletedAt).toLocaleDateString()
              : '—'}
            . Next TLPT due{' '}
            <strong>
              {programme.nextTlptDueAt
                ? new Date(programme.nextTlptDueAt).toLocaleDateString()
                : '—'}
            </strong>
            {dueSoon ? ' — due within 90 days.' : '.'}
          </p>
        )}
      </div>

      {/* Sections */}
      {SECTIONS.map((s) => (
        <section key={s.key} className="rounded-lg border p-5">
          <div className="mb-3 flex items-center justify-between border-b pb-2">
            <h3 className="text-sm font-semibold">{s.title}</h3>
            <span className="text-xs text-muted-foreground">{s.article}</span>
          </div>
          <SectionBody data={programme[s.key] as Record<string, unknown> | null} />
        </section>
      ))}

      {programme.llmDraftedAt && (
        <p className="text-xs text-muted-foreground">
          AI-drafted scaffold from your in-scope penetration tests — review before
          approval. A resilience testing programme is a regulatory artifact.
        </p>
      )}
    </div>
  );
}
