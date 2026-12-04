'use client';

import type { EvidenceAutomation, EvidenceAutomationRun } from '@db';
import { CheckCircle2, Circle, Loader2, Sparkles, XCircle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';

interface AutomationIndicatorProps {
  automations?: Array<{
    id: string;
    isEnabled: boolean;
    name: string;
    runs?: Array<{
      status: string;
      success: boolean | null;
      evaluationStatus: string | null;
      createdAt: Date;
    }>;
  }>;
  variant?: 'badge' | 'inline';
}

export function AutomationIndicator({ automations = [], variant = 'badge' }: AutomationIndicatorProps) {
  const t = useTranslations('tasks');
  const automationState = useMemo(() => {
    if (!automations || automations.length === 0) return null;

    const enabled = automations.filter((a) => a.isEnabled);
    if (enabled.length === 0) return null;

    // Get latest run from all enabled automations
    const latestRuns = enabled
      .map((a) => a.runs?.[0])
      .filter(Boolean)
      .sort((a, b) => {
        if (!a?.createdAt || !b?.createdAt) return 0;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });

    const latestRun = latestRuns[0];
    if (!latestRun) {
      return {
        count: enabled.length,
        status: 'no-runs' as const,
        health: 'unknown' as const,
      };
    }

    // Determine health based on run status and evaluation
    let health: 'healthy' | 'warning' | 'error' | 'unknown' = 'unknown';
    if (latestRun.status === 'completed' && latestRun.success) {
      health = latestRun.evaluationStatus === 'fail' ? 'warning' : 'healthy';
    } else if (latestRun.status === 'failed' || latestRun.evaluationStatus === 'fail') {
      health = 'error';
    } else if (latestRun.status === 'running') {
      health = 'unknown';
    }

    return {
      count: enabled.length,
      status: latestRun.status,
      health,
      hasEvaluation: latestRun.evaluationStatus !== null,
    };
  }, [automations]);

  if (!automationState) return null;

  if (variant === 'inline') {
    return (
      <div className="flex items-center gap-1.5">
        <div className="relative">
          <Sparkles className={`h-3.5 w-3.5 ${
            automationState.health === 'healthy'
              ? 'text-primary'
              : automationState.health === 'warning'
                ? 'text-warning-foreground'
                : automationState.health === 'error'
                  ? 'text-destructive'
                  : 'text-muted-foreground'
          }`} />
          {automationState.status === 'running' && (
            <Loader2 className="absolute -top-0.5 -right-0.5 h-2 w-2 animate-spin text-warning-foreground" />
          )}
        </div>
        <span className="text-muted-foreground text-[10px] font-medium">
          {automationState.count > 1 ? `${automationState.count}x` : 'AI'}
        </span>
      </div>
    );
  }

  // Badge variant
  const healthColors = {
    healthy: 'bg-primary/10 text-primary border-primary/30',
    warning: 'bg-warning/10 text-warning-foreground border-warning/30',
    error: 'bg-destructive/10 text-destructive border-destructive/30',
    unknown: 'bg-muted text-muted-foreground border-border',
  };

  const healthIcons = {
    healthy: CheckCircle2,
    warning: Circle,
    error: XCircle,
    unknown: Sparkles,
  };

  const Icon = healthIcons[automationState.health];

  return (
    <div
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[10px] font-medium ${healthColors[automationState.health]}`}
    >
      <Icon className={`h-3 w-3 shrink-0 ${
        automationState.status === 'running' ? 'animate-pulse' : ''
      }`} />
      <span>
        {automationState.count > 1 ? t('automationsCount', { count: automationState.count }) : t('automated')}
      </span>
    </div>
  );
}

