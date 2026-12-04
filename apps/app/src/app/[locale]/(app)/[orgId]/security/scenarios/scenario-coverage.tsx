'use client';

import { Badge } from '@matproof/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';

export type CoverageStatus =
  | 'attempted' | 'succeeded' | 'blocked' | 'detected' | 'not_run';

export interface CoverageTechnique {
  tacticId: string;
  techniqueId: string;
  techniqueName: string;
  latestStatus: CoverageStatus;
  runCount: number;
}

export interface CoverageTactic {
  tacticId: string;
  techniques: CoverageTechnique[];
}

export interface CoverageData {
  totalRuns: number;
  tactics: CoverageTactic[];
}

const STATUS_STYLE: Record<CoverageStatus, { label: string; className: string }> = {
  succeeded: { label: 'Succeeded', className: 'border-destructive/30 bg-destructive/10 text-destructive' },
  blocked: { label: 'Blocked', className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' },
  detected: { label: 'Detected', className: 'border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400' },
  attempted: { label: 'Attempted', className: 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400' },
  not_run: { label: 'Not run', className: 'border-muted-foreground/20 bg-muted text-muted-foreground' },
};

export function ScenarioCoverage({ data }: { data: CoverageData }) {
  if (data.totalRuns === 0 || data.tactics.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No scenario runs yet. Run a scenario from the Catalog to start building your
          ATT&CK coverage — the latest outcome for every technique you&apos;ve exercised
          shows up here as DORA Art.&nbsp;25 evidence.
        </CardContent>
      </Card>
    );
  }

  const totalTechniques = data.tactics.reduce((n, t) => n + t.techniques.length, 0);
  const exploitable = data.tactics.reduce(
    (n, t) => n + t.techniques.filter((x) => x.latestStatus === 'succeeded').length,
    0,
  );
  const defended = data.tactics.reduce(
    (n, t) => n + t.techniques.filter((x) => x.latestStatus === 'blocked').length,
    0,
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">{data.totalRuns}</span> scenario run
          {data.totalRuns === 1 ? '' : 's'}
        </span>
        <span className="text-muted-foreground">
          <span className="font-semibold text-foreground">{totalTechniques}</span> ATT&CK techniques exercised
        </span>
        <span className="text-destructive">{exploitable} currently exploitable</span>
        <span className="text-emerald-600 dark:text-emerald-400">{defended} blocked by a control</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.tactics.map((tactic) => (
          <Card key={tactic.tacticId}>
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <span className="font-mono text-xs text-muted-foreground">{tactic.tacticId}</span>
                <span className="text-muted-foreground">·</span>
                <span>{tactic.techniques.length} technique{tactic.techniques.length === 1 ? '' : 's'}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-1.5">
              {tactic.techniques.map((tech) => {
                const s = STATUS_STYLE[tech.latestStatus] ?? STATUS_STYLE.attempted;
                return (
                  <Badge
                    key={tech.techniqueId}
                    variant="outline"
                    className={`gap-1 ${s.className}`}
                    title={`${tech.techniqueName} — latest: ${s.label} (${tech.runCount} run${tech.runCount === 1 ? '' : 's'})`}
                  >
                    <span className="font-mono">{tech.techniqueId}</span>
                    {tech.runCount > 1 && (
                      <span className="opacity-70">×{tech.runCount}</span>
                    )}
                  </Badge>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
