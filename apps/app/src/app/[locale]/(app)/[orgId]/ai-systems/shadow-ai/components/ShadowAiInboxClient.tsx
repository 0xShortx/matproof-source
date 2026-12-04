'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

export type ShadowAiStatus =
  | 'discovered'
  | 'under_review'
  | 'sanctioned'
  | 'prohibited'
  | 'ignored';

export interface ShadowAiSignal {
  id: string;
  toolKey: string;
  toolLabel: string;
  source: 'device' | 'oauth';
  status: ShadowAiStatus;
  deviceCount: number;
  userCount: number;
  evidence: { sampleApps?: string[]; scopes?: string[] } | null;
  firstSeenAt: string;
  lastSeenAt: string;
  aiSystem: { id: string; name: string } | null;
  triagedBy: { user: { name: string | null; email: string | null } | null } | null;
}

const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

function statusBadge(status: ShadowAiStatus): string {
  switch (status) {
    case 'sanctioned':
      return 'bg-primary/10 text-primary';
    case 'prohibited':
      return 'bg-destructive/10 text-destructive';
    case 'ignored':
      return 'bg-muted text-muted-foreground line-through';
    case 'under_review':
      return 'bg-warning/10 text-warning-foreground';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export function ShadowAiInboxClient({
  orgId,
  initialSignals,
}: {
  orgId: string;
  initialSignals: ShadowAiSignal[];
}) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [discovering, setDiscovering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const post = async (path: string, body?: unknown): Promise<Response> =>
    fetch(`${apiBase}/v1/shadow-ai/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Organization-Id': orgId },
      credentials: 'include',
      ...(body ? { body: JSON.stringify(body) } : {}),
    });

  const runDiscovery = async () => {
    setError(null);
    setDiscovering(true);
    try {
      const res = await post('discover');
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b?.message || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Discovery failed');
    } finally {
      setDiscovering(false);
    }
  };

  const triage = async (id: string, action: string) => {
    setError(null);
    setBusyId(id);
    try {
      const res = await post(`signals/${id}/triage`, { action });
      if (!res.ok) {
        const b = await res.json().catch(() => ({}));
        throw new Error(b?.message || `HTTP ${res.status}`);
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          {initialSignals.length} tool{initialSignals.length === 1 ? '' : 's'} discovered.
          Endpoint scan refreshes daily; OAuth/SaaS discovery is coming.
        </p>
        <button
          type="button"
          onClick={runDiscovery}
          disabled={discovering}
          className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-60"
        >
          {discovering ? 'Scanning…' : 'Run discovery now'}
        </button>
      </div>

      {error && (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error}
        </p>
      )}

      {initialSignals.length === 0 ? (
        <section className="rounded-lg border p-10 text-center">
          <h3 className="text-base font-semibold">No shadow AI detected yet</h3>
          <p className="mx-auto mt-2 max-w-prose text-sm text-muted-foreground">
            Once your managed devices report their installed apps, any AI tools
            (ChatGPT, Copilot, Cursor, Claude, Ollama, …) show up here for triage.
            Use “Run discovery now” to classify the latest inventory.
          </p>
        </section>
      ) : (
        <section className="overflow-hidden rounded-lg border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">Tool</th>
                <th className="px-4 py-3 text-left font-medium">Source</th>
                <th className="px-4 py-3 text-left font-medium">Seen on</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="px-4 py-3 text-right font-medium">Triage</th>
              </tr>
            </thead>
            <tbody>
              {initialSignals.map((s) => {
                const reach =
                  s.source === 'device'
                    ? `${s.deviceCount} device${s.deviceCount === 1 ? '' : 's'}`
                    : `${s.userCount} user${s.userCount === 1 ? '' : 's'}`;
                const open = s.status === 'discovered' || s.status === 'under_review';
                return (
                  <tr key={s.id} className="border-t align-top hover:bg-muted/20">
                    <td className="px-4 py-3">
                      <p className="font-medium">{s.toolLabel}</p>
                      {s.evidence?.sampleApps?.length ? (
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {s.evidence.sampleApps.slice(0, 2).join(', ')}
                        </p>
                      ) : null}
                      {s.aiSystem ? (
                        <p className="mt-0.5 text-xs text-primary">
                          → registered as {s.aiSystem.name}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                        {s.source}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{reach}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge(s.status)}`}
                      >
                        {s.status.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {open && (
                          <>
                            <button
                              type="button"
                              onClick={() => triage(s.id, 'sanction')}
                              disabled={busyId === s.id}
                              className="rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-60"
                              title="Register into the AI System inventory + classify"
                            >
                              Sanction
                            </button>
                            <button
                              type="button"
                              onClick={() => triage(s.id, 'prohibit')}
                              disabled={busyId === s.id}
                              className="rounded-md border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-60"
                            >
                              Prohibit
                            </button>
                            <button
                              type="button"
                              onClick={() => triage(s.id, 'ignore')}
                              disabled={busyId === s.id}
                              className="rounded-md border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-60"
                            >
                              Ignore
                            </button>
                          </>
                        )}
                        {!open && (
                          <button
                            type="button"
                            onClick={() => triage(s.id, 'reopen')}
                            disabled={busyId === s.id}
                            className="rounded-md border px-2.5 py-1 text-xs hover:bg-muted disabled:opacity-60"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
