'use client';

import { useScenarioResults } from '../hooks/use-penetration-tests';
import type { ScenarioTechniqueStatus } from '@/lib/security/penetration-tests-client';
import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Crosshair, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ScenarioMeta {
  name: string;
  threatActor: string;
  objective: string;
  attackTactics: string[];
  attackTechniques: string[];
}

const STATUS_STYLE: Record<ScenarioTechniqueStatus, { label: string; className: string; dot: string }> = {
  succeeded: { label: 'Succeeded', className: 'border-destructive/30 bg-destructive/10 text-destructive', dot: 'bg-destructive' },
  blocked: { label: 'Blocked', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', dot: 'bg-emerald-500' },
  detected: { label: 'Detected', className: 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400', dot: 'bg-blue-500' },
  attempted: { label: 'Attempted', className: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400', dot: 'bg-amber-500' },
  not_run: { label: 'Not run', className: 'border-muted-foreground/20 bg-muted text-muted-foreground', dot: 'bg-muted-foreground/40' },
};

const TERMINAL = new Set(['completed', 'failed', 'cancelled']);

export function ScenarioKillChain({
  orgId,
  reportId,
  meta,
}: {
  orgId: string;
  reportId: string;
  meta: ScenarioMeta;
}) {
  const [poll, setPoll] = useState(true);
  const { data, isLoading } = useScenarioResults(orgId, reportId, poll);

  useEffect(() => {
    if (data?.status && TERMINAL.has(data.status)) setPoll(false);
  }, [data?.status]);

  const results = data?.results ?? [];
  const executedIds = new Set(results.map((r) => r.techniqueId));
  const queued = meta.attackTechniques.filter((t) => !executedIds.has(t));
  const running = !data || !TERMINAL.has(data.status ?? '');
  const succeeded = results.filter((r) => r.status === 'succeeded').length;
  const blocked = results.filter((r) => r.status === 'blocked').length;

  return (
    <Card className="border-primary/20">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Crosshair className="h-4 w-4 text-muted-foreground" />
              <CardTitle>ATT&CK Kill-Chain</CardTitle>
              <Badge variant="outline" className="border-primary/30 bg-primary/10 text-primary">
                Scenario · DORA Art. 25
              </Badge>
              {running && (
                <span className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Loader2 className="h-3 w-3 animate-spin" /> live
                </span>
              )}
            </div>
            <CardDescription className="mt-1">
              <span className="font-medium text-foreground">{meta.threatActor}</span> — {meta.objective}
            </CardDescription>
          </div>
          <div className="shrink-0 text-right text-xs text-muted-foreground">
            <div>
              {results.length}/{meta.attackTechniques.length} techniques
            </div>
            <div className="mt-0.5 flex items-center justify-end gap-2">
              <span className="text-destructive">{succeeded} succeeded</span>
              <span className="text-emerald-600 dark:text-emerald-400">{blocked} blocked</span>
            </div>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading && results.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading kill-chain…
          </p>
        )}
        {!isLoading && results.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {running
              ? 'The adversary is walking the kill-chain — techniques appear here as they execute.'
              : 'No technique results were recorded for this run.'}
          </p>
        )}

        <ol className="space-y-2">
          {results.map((r, i) => {
            const s = STATUS_STYLE[r.status] ?? STATUS_STYLE.attempted;
            const excerpt = r.evidence?.outputExcerpt ?? r.evidence?.notes;
            return (
              <li
                key={r.techniqueId}
                className="flex items-start gap-3 rounded-md border bg-card/40 p-3"
              >
                <div className="flex flex-col items-center pt-0.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${s.dot}`} />
                  {i < results.length - 1 && <span className="mt-1 h-full w-px flex-1 bg-border" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">{r.tacticId}</span>
                    <span className="font-mono text-xs font-semibold">{r.techniqueId}</span>
                    <span className="text-sm">{r.techniqueName}</span>
                    <Badge variant="outline" className={`ml-auto shrink-0 ${s.className}`}>
                      {s.label}
                    </Badge>
                  </div>
                  {excerpt && (
                    <p className="mt-1 line-clamp-2 break-words text-xs text-muted-foreground">
                      {r.evidence?.tool ? <span className="font-mono">[{r.evidence.tool}] </span> : null}
                      {excerpt}
                    </p>
                  )}
                  {r.findingExternalId && (
                    <span className="mt-1 inline-block font-mono text-[11px] text-primary">
                      → {r.findingExternalId}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        {queued.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs text-muted-foreground">
              {running ? 'Queued:' : 'Not reached:'}
            </span>
            {queued.map((t) => (
              <Badge key={t} variant="outline" className="font-mono text-[11px] text-muted-foreground">
                {t}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
