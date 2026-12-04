'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { Progress } from '@matproof/ui/progress';
import { Badge } from '@matproof/ui/badge';
import { cn } from '@matproof/ui/cn';
import { FileCheck, ShieldCheck, AlertTriangle, XCircle } from 'lucide-react';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';

interface RequirementCoverage {
  requirementId: string;
  identifier: string;
  name: string;
  module: string | null;
  severity: string | null;
  evidenceCount: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
}

interface EvidenceCoverageData {
  total: number;
  covered: number;
  pending: number;
  uncovered: number;
  percentage: number;
  requirements: RequirementCoverage[];
}

interface EvidenceCoverageProps {
  coverage: EvidenceCoverageData;
  frameworkInstanceId: string;
  orgId: string;
}

export function EvidenceCoverage({
  coverage,
  frameworkInstanceId,
  orgId,
}: EvidenceCoverageProps) {
  const [showTable, setShowTable] = useState(false);
  const [filter, setFilter] = useState<'all' | 'covered' | 'pending' | 'missing'>('all');
  const router = useRouter();

  // `frameworkInstanceId` and `orgId` were passed in from the page and then
  // never used: the table told a reader which requirements had no evidence and
  // gave them no way to go and attach any. The requirement page is where
  // evidence is linked, so each row goes there.
  const openRequirement = (requirementId: string) => {
    router.push(
      `/${orgId}/frameworks/${frameworkInstanceId}/requirements/${requirementId}`,
    );
  };

  const getColor = (pct: number) => {
    if (pct >= 80) return 'text-primary';
    if (pct >= 50) return 'text-warning-foreground';
    return 'text-destructive';
  };

  const severityStyles: Record<string, string> = {
    critical: 'bg-destructive/15 text-destructive font-semibold',
    high: 'bg-destructive/10 text-destructive',
    medium: 'bg-warning/10 text-warning-foreground',
    low: 'bg-primary/10 text-primary',
  };

  const filteredRequirements = coverage.requirements.filter((r) => {
    if (filter === 'covered') return r.approvedCount > 0;
    if (filter === 'pending') return r.approvedCount === 0 && r.pendingCount > 0;
    if (filter === 'missing') return r.approvedCount === 0 && r.pendingCount === 0;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Summary Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileCheck className="h-4 w-4" />
            Evidence Coverage
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-end gap-4">
            <div className="flex-1">
              <div className="mb-2 flex items-baseline gap-2">
                <span className={cn('text-3xl font-bold tabular-nums', getColor(coverage.percentage))}>
                  {coverage.percentage}
                </span>
                <span className="text-muted-foreground text-sm">% of requirements have approved evidence</span>
              </div>
              <Progress value={coverage.percentage} className="h-2" />
            </div>
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" />
              {coverage.covered} covered
            </span>
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 text-warning-foreground" />
              {coverage.pending} pending
            </span>
            <span className="flex items-center gap-1.5">
              <XCircle className="h-3.5 w-3.5 text-destructive" />
              {coverage.uncovered} missing
            </span>
            <span>
              {coverage.total} total
            </span>
          </div>
          <button
            onClick={() => setShowTable(!showTable)}
            className="text-xs font-medium text-primary hover:underline"
          >
            {showTable ? 'Hide details' : 'Show requirement details'}
          </button>
        </CardContent>
      </Card>

      {/* Detailed Table */}
      {showTable && (
        <Card>
          <CardContent className="pt-4">
            {/* Filters */}
            <div className="mb-4 flex items-center gap-2">
              {(['all', 'missing', 'pending', 'covered'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                    filter === f
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted text-muted-foreground hover:bg-muted/80',
                  )}
                >
                  {f === 'all' ? `All (${coverage.total})` : null}
                  {f === 'covered' ? `Covered (${coverage.covered})` : null}
                  {f === 'pending' ? `Pending (${coverage.pending})` : null}
                  {f === 'missing' ? `Missing (${coverage.uncovered})` : null}
                </button>
              ))}
            </div>

            {/* Table */}
            <div className="rounded-lg border">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Status</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">ID</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Requirement</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Module</th>
                    <th className="px-4 py-2.5 text-left font-medium text-muted-foreground">Severity</th>
                    <th className="px-4 py-2.5 text-right font-medium text-muted-foreground">Evidence</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRequirements.map((req) => {
                    const status =
                      req.approvedCount > 0
                        ? 'covered'
                        : req.pendingCount > 0
                          ? 'pending'
                          : 'missing';

                    return (
                      <tr
                        key={req.requirementId}
                        role="button"
                        tabIndex={0}
                        onClick={() => openRequirement(req.requirementId)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openRequirement(req.requirementId);
                          }
                        }}
                        className="cursor-pointer border-b last:border-0 hover:bg-muted/20"
                      >
                        <td className="px-4 py-2.5">
                          {status === 'covered' && (
                            <ShieldCheck className="h-4 w-4 text-primary" />
                          )}
                          {status === 'pending' && (
                            <AlertTriangle className="h-4 w-4 text-warning-foreground" />
                          )}
                          {status === 'missing' && (
                            <XCircle className="h-4 w-4 text-destructive" />
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                          {req.identifier || '—'}
                        </td>
                        <td className="max-w-[300px] truncate px-4 py-2.5">{req.name}</td>
                        <td className="max-w-[200px] truncate px-4 py-2.5 text-xs text-muted-foreground">
                          {req.module || '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          {req.severity && (
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                                severityStyles[req.severity] ?? 'bg-muted text-muted-foreground',
                              )}
                            >
                              {req.severity}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {req.approvedCount > 0 && (
                              <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10 text-xs">
                                {req.approvedCount}
                              </Badge>
                            )}
                            {req.pendingCount > 0 && (
                              <Badge variant="outline" className="text-warning-foreground border-warning/30 bg-warning/10 text-xs">
                                {req.pendingCount}
                              </Badge>
                            )}
                            {req.evidenceCount === 0 && (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
