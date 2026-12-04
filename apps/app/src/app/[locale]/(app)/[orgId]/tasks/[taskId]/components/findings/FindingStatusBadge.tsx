'use client';

import { Badge } from '@matproof/ui/badge';
import { FindingStatus } from '@db';
import { cn } from '@/lib/utils';
import { useTranslations } from 'next-intl';

const STATUS_CONFIG: Record<
  FindingStatus,
  { labelKey: string; variant: 'default' | 'secondary' | 'destructive' | 'outline'; className: string }
> = {
  open: {
    labelKey: 'findingStatusOpen',
    variant: 'destructive',
    className: 'bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/10',
  },
  ready_for_review: {
    labelKey: 'findingStatusReadyForReview',
    variant: 'secondary',
    className: 'bg-warning/10 text-warning-foreground border-warning/30 hover:bg-warning/10',
  },
  needs_revision: {
    labelKey: 'findingStatusNeedsRevision',
    variant: 'secondary',
    className: 'bg-destructive/10 text-destructive border-destructive/30 hover:bg-destructive/10',
  },
  closed: {
    labelKey: 'findingStatusClosed',
    variant: 'default',
    className: 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/10',
  },
};

interface FindingStatusBadgeProps {
  status: FindingStatus;
  className?: string;
}

export function FindingStatusBadge({ status, className }: FindingStatusBadgeProps) {
  const t = useTranslations('evidence');
  const config = STATUS_CONFIG[status];

  return (
    <Badge variant={config.variant} className={cn(config.className, className)}>
      {t(config.labelKey)}
    </Badge>
  );
}
