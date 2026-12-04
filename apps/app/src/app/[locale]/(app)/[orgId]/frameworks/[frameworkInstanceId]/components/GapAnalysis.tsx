'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { Badge } from '@matproof/ui/badge';
import { cn } from '@matproof/ui/cn';
import { AlertTriangle, ShieldCheck, Target, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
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

interface GapAnalysisProps {
  coverageRequirements: RequirementCoverage[];
  frameworkInstanceId: string;
  orgId: string;
}

const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const SEVERITY_DOT: Record<string, string> = {
  critical: 'bg-destructive',
  high: 'bg-destructive',
  medium: 'bg-warning',
  low: 'bg-muted-foreground/40',
};

const SEVERITY_PILL: Record<string, string> = {
  critical: 'bg-destructive/15 text-destructive font-semibold',
  high: 'bg-destructive/10 text-destructive',
  medium: 'bg-warning/10 text-warning-foreground',
  low: 'bg-primary/10 text-primary',
};

const INITIAL_VISIBLE = 10;

export function GapAnalysis({
  coverageRequirements,
  frameworkInstanceId,
  orgId,
}: GapAnalysisProps) {
  const t = useTranslations('frameworks.gapAnalysis');
  const [showAll, setShowAll] = useState(false);

  const gaps = coverageRequirements
    .filter((r) => r.approvedCount === 0)
    .map((r) => ({
      ...r,
      gapStatus: (r.pendingCount > 0 ? 'pending' : 'uncovered') as
        | 'pending'
        | 'uncovered',
    }))
    .sort((a, b) => {
      if (a.gapStatus !== b.gapStatus) {
        return a.gapStatus === 'uncovered' ? -1 : 1;
      }
      const aw = SEVERITY_WEIGHT[a.severity ?? ''] ?? 0;
      const bw = SEVERITY_WEIGHT[b.severity ?? ''] ?? 0;
      if (aw !== bw) return bw - aw;
      return (a.identifier || '').localeCompare(b.identifier || '');
    });

  const uncoveredCount = gaps.filter((g) => g.gapStatus === 'uncovered').length;
  const pendingCount = gaps.filter((g) => g.gapStatus === 'pending').length;

  const visibleGaps = showAll ? gaps : gaps.slice(0, INITIAL_VISIBLE);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-4 w-4" />
          {t('title')}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {gaps.length === 0 ? (
          <div className="flex items-center gap-3 rounded-md border border-primary/20 bg-primary/5 px-4 py-3">
            <ShieldCheck className="h-5 w-5 text-primary" />
            <div className="text-sm">
              <div className="font-medium">{t('allCovered')}</div>
              <div className="text-muted-foreground text-xs">
                {t('allCoveredDescription')}
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <XCircle className="h-3.5 w-3.5 text-destructive" />
                {t('uncovered', { count: uncoveredCount })}
              </span>
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 text-warning-foreground" />
                {t('pendingReview', { count: pendingCount })}
              </span>
              <span className="text-xs">
                {t('rankedBySeverity')}
              </span>
            </div>

            <ul className="divide-y rounded-lg border">
              {visibleGaps.map((gap) => (
                <li
                  key={gap.requirementId}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-muted/20"
                >
                  <span
                    className={cn(
                      'h-2 w-2 shrink-0 rounded-full',
                      SEVERITY_DOT[gap.severity ?? ''] ??
                        'bg-muted-foreground/40',
                    )}
                    aria-hidden
                  />

                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <Badge
                      variant="outline"
                      className="font-mono text-[10px] tracking-tight"
                    >
                      {gap.identifier || '—'}
                    </Badge>
                    <span className="truncate text-sm">{gap.name}</span>
                    {gap.severity && (
                      <span
                        className={cn(
                          'hidden shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-medium md:inline-flex',
                          SEVERITY_PILL[gap.severity] ??
                            'bg-muted text-muted-foreground',
                        )}
                      >
                        {gap.severity}
                      </span>
                    )}
                  </div>

                  <Badge
                    variant="outline"
                    className={cn(
                      'shrink-0 text-xs',
                      gap.gapStatus === 'pending'
                        ? 'text-warning-foreground border-warning/30 bg-warning/10'
                        : 'text-destructive border-destructive/30 bg-destructive/10',
                    )}
                  >
                    {gap.gapStatus === 'pending'
                      ? t('statusPending')
                      : t('statusUncovered')}
                  </Badge>

                  <Link
                    href={`/${orgId}/frameworks/${frameworkInstanceId}/requirements/${gap.requirementId}`}
                    className="shrink-0 text-xs font-medium text-primary hover:underline"
                  >
                    {t('addEvidence')}
                  </Link>
                </li>
              ))}
            </ul>

            {gaps.length > INITIAL_VISIBLE && (
              <button
                onClick={() => setShowAll(!showAll)}
                className="text-xs font-medium text-primary hover:underline"
              >
                {showAll
                  ? t('showFewer')
                  : t('showAll', { count: gaps.length })}
              </button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
