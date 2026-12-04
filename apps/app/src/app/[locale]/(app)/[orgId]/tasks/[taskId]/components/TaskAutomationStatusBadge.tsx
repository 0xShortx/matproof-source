'use client';

import { Badge } from '@matproof/ui/badge';
import { cn } from '@matproof/ui/cn';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@matproof/ui/tooltip';
import type { TaskAutomationStatus } from '@db';
import { useTranslations } from 'next-intl';

interface TaskAutomationStatusBadgeProps {
  status: TaskAutomationStatus;
  className?: string;
}

export function TaskAutomationStatusBadge({ status, className }: TaskAutomationStatusBadgeProps) {
  const t = useTranslations('evidence');

  if (status === 'AUTOMATED') {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge
              variant="outline"
              className={cn(
                'inline-flex items-center gap-1.5 border-primary/20 bg-primary/10 text-primary hover:bg-primary/15 cursor-help',
                className,
              )}
            >
              <span className="text-xs font-medium">{t('automated')}</span>
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>{t('automatedTooltip')}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge
            variant="outline"
            className={cn(
              'inline-flex items-center gap-1.5 border-muted-foreground/20 bg-muted text-muted-foreground hover:bg-muted/80 cursor-help',
              className,
            )}
          >
            <span className="text-xs font-medium">{t('manual')}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent>
          <p>{t('manualTooltip')}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
