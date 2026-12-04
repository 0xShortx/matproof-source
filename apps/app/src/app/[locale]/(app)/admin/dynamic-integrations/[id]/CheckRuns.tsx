'use client';

import { api } from '@/lib/api-client';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Loader2, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

const ENDPOINT = '/v1/admin/dynamic-integrations';

interface CheckRunResult {
  id: string;
  passed: boolean;
  title: string;
  resourceType: string;
  resourceId: string;
  severity: string | null;
  remediation: string | null;
}

interface CheckRun {
  id: string;
  checkId: string;
  checkName: string;
  connectionId: string;
  status: string;
  startedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  totalChecked: number | null;
  passedCount: number | null;
  failedCount: number | null;
  errorMessage: string | null;
  results: CheckRunResult[];
}

/**
 * Recent runs of this integration's checks, across every organisation connected
 * to it. This is the feedback loop for authoring: edit a definition, wait for a
 * run, then read what the DSL actually produced.
 *
 * Empty until at least one organisation connects the integration.
 */
export function CheckRuns({ integrationId }: { integrationId: string }) {
  const [runs, setRuns] = useState<CheckRun[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const response = await api.get<{ runs: CheckRun[]; total: number }>(
      `${ENDPOINT}/${integrationId}/check-runs`,
    );
    setLoading(false);

    if (response.error) {
      toast.error(response.error);
      return;
    }
    setRuns(response.data?.runs ?? []);
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-medium">Recent runs</h3>
        <Button variant="outline" size="sm" onClick={load} disabled={loading}>
          {loading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="mr-2 h-4 w-4" />
          )}
          Load runs
        </Button>
      </div>

      {runs !== null && runs.length === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            No runs yet. Runs appear once an organisation connects this integration and its
            checks execute.
          </CardContent>
        </Card>
      )}

      {runs?.map((run) => (
        <Card key={run.id}>
          <CardContent className="space-y-2 py-4">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-4 text-left"
              onClick={() => setExpanded(expanded === run.id ? null : run.id)}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{run.checkName}</span>
                  <Badge variant={run.status === 'success' ? 'default' : 'destructive'}>
                    {run.status}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {run.startedAt ? new Date(run.startedAt).toLocaleString() : 'not started'} ·{' '}
                  {run.passedCount ?? 0} passed · {run.failedCount ?? 0} failed ·{' '}
                  {run.durationMs ?? 0} ms
                </p>
              </div>
              <span className="text-xs text-muted-foreground">
                {expanded === run.id ? 'Hide' : 'Details'}
              </span>
            </button>

            {run.errorMessage && (
              <p className="rounded bg-destructive/5 p-2 text-xs text-destructive">
                {run.errorMessage}
              </p>
            )}

            {expanded === run.id && (
              <div className="space-y-1 border-t pt-2">
                {run.results.length === 0 && (
                  <p className="text-xs text-muted-foreground">This run recorded no results.</p>
                )}
                {run.results.map((result) => (
                  <div key={result.id} className="flex items-start gap-2 text-xs">
                    <Badge variant={result.passed ? 'default' : 'destructive'}>
                      {result.passed ? 'pass' : 'fail'}
                    </Badge>
                    <div className="min-w-0">
                      <p className="font-medium">{result.title}</p>
                      <p className="text-muted-foreground">
                        {result.resourceType} · {result.resourceId}
                        {result.severity ? ` · ${result.severity}` : ''}
                      </p>
                      {result.remediation && (
                        <p className="text-muted-foreground">{result.remediation}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
