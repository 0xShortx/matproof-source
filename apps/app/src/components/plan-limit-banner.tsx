'use client';

import { AlertTriangle, Info } from 'lucide-react';
import { Link } from '@/i18n/navigation';

interface PlanLimitBannerProps {
  current: number;
  max: number;
  resource: string;
  orgId: string;
}

export function PlanLimitBanner({ current, max, resource, orgId }: PlanLimitBannerProps) {
  // Don't show for unlimited plans
  if (!Number.isFinite(max)) return null;

  // Special case: max === 0 means the feature requires a paid plan
  if (max === 0) {
    return (
      <div className="rounded-md bg-blue-50 border border-blue-200 p-4 flex items-start gap-3 dark:bg-blue-950/30 dark:border-blue-900">
        <AlertTriangle className="w-5 h-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
            {resource.charAt(0).toUpperCase() + resource.slice(1)} require a paid plan.
          </p>
          <p className="text-sm text-blue-700 dark:text-blue-300 mt-1">
            Upgrade to connect your tools and unlock this feature.
          </p>
          <Link
            href={`/upgrade/${orgId}`}
            className="inline-flex items-center mt-2 px-3 py-1.5 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 transition-colors"
          >
            Upgrade Now
          </Link>
        </div>
      </div>
    );
  }

  const percentage = max > 0 ? (current / max) * 100 : 0;

  if (percentage < 80) return null;

  const isAtLimit = current >= max;

  // At the limit is a normal state (Starter includes exactly 1 framework), not an error.
  if (isAtLimit) {
    return (
      <div className="rounded-md border bg-muted/40 p-4 flex items-start gap-3">
        <Info className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm text-muted-foreground">
            Your plan includes {max} {max === 1 ? resource : `${resource}s`}, and you use {current}.{' '}
            <Link
              href={`/upgrade/${orgId}`}
              className="font-medium text-foreground underline underline-offset-2"
            >
              Upgrade to add more.
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-md bg-yellow-50 border border-yellow-200 p-4 flex items-start gap-3 dark:bg-yellow-950/30 dark:border-yellow-900">
      <AlertTriangle className="w-5 h-5 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-yellow-800 dark:text-yellow-200">
          You&apos;re using {current}/{max} {resource}s.{' '}
          <Link
            href={`/upgrade/${orgId}`}
            className="font-medium underline underline-offset-2 hover:text-yellow-900 dark:hover:text-yellow-100"
          >
            Upgrade for more.
          </Link>
        </p>
      </div>
    </div>
  );
}
