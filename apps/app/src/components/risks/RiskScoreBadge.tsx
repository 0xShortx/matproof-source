import { cn } from '@/lib/utils';
import type { Impact, Likelihood } from '@db';
import { getRiskScore, type RiskLevel } from '@/lib/risk-score';

const LEVEL_CLASSES: Record<RiskLevel, string> = {
  'very-low': 'bg-primary/10 border-primary/30 text-primary',
  low: 'bg-primary/10 border-primary/30 text-primary',
  medium: 'bg-warning/10 border-warning/40 text-warning-foreground',
  high: 'bg-destructive/10 border-destructive/40 text-destructive',
  'very-high': 'bg-destructive/15 border-destructive/50 text-destructive font-semibold',
};

const LEVEL_LABEL: Record<RiskLevel, string> = {
  'very-low': 'Very low',
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  'very-high': 'Very high',
};

export interface RiskScoreBadgeProps {
  likelihood: Likelihood;
  impact: Impact;
  className?: string;
}

export function RiskScoreBadge({ likelihood, impact, className }: RiskScoreBadgeProps) {
  const { score, level } = getRiskScore(likelihood, impact);
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center rounded-md border px-2 py-0.5 text-xs font-medium tabular-nums',
        LEVEL_CLASSES[level],
        className,
      )}
      title={`${LEVEL_LABEL[level]} risk`}
    >
      {score}/10
    </span>
  );
}
