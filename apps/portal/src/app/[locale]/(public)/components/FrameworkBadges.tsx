'use client';

import type { FrameworkInfo } from '../types/trust';
import { CheckCircle2, Clock, Loader2 } from 'lucide-react';

const STATUS_CONFIG: Record<
  string,
  { label: string; icon: React.ReactNode; className: string }
> = {
  compliant: {
    label: 'Compliant',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  in_progress: {
    label: 'In Progress',
    icon: <Loader2 className="h-3.5 w-3.5" />,
    className: 'bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950/40 dark:text-yellow-300 dark:border-yellow-800',
  },
  started: {
    label: 'Started',
    icon: <Clock className="h-3.5 w-3.5" />,
    className: 'bg-muted text-muted-foreground border-border',
  },
};

interface FrameworkBadgesProps {
  frameworks: FrameworkInfo[];
}

export function FrameworkBadges({ frameworks }: FrameworkBadgesProps) {
  if (frameworks.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {frameworks.map((fw) => {
        const config = STATUS_CONFIG[fw.status] ?? STATUS_CONFIG.started;
        return (
          <div
            key={fw.key}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium ${config.className}`}
          >
            {config.icon}
            <span>{fw.label}</span>
            <span className="opacity-60">·</span>
            <span className="opacity-80">{config.label}</span>
          </div>
        );
      })}
    </div>
  );
}
