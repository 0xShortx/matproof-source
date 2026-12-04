'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface TimelineStage {
  stage: string;
  label: string;
  deadline: string;
  hoursFromDiscovery: number;
  isOverdue: boolean;
  isComplete: boolean;
  completedAt: string | null;
}

interface TimelineData {
  vulnId: string;
  enisaStatus: string;
  discoveredAt: string;
  stages: TimelineStage[];
}

export function EnisaTimeline({
  timeline,
  productId,
  vulnId,
  orgId,
}: {
  timeline: TimelineData;
  productId: string;
  vulnId: string;
  orgId: string;
}) {
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [isInitiating, setIsInitiating] = useState(false);
  const router = useRouter();
  const t = useTranslations('products');

  const isNotStarted =
    timeline.enisaStatus === 'not_required';

  const handleInitiate = async () => {
    setIsInitiating(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/vulnerabilities/${vulnId}/enisa/initiate`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
        },
      );
      if (res.ok) router.refresh();
    } catch {
      // Silently fail
    } finally {
      setIsInitiating(false);
    }
  };

  const handleAdvance = async (stage: string) => {
    setIsAdvancing(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/products/${productId}/vulnerabilities/${vulnId}/enisa/advance`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ stage }),
          credentials: 'include',
        },
      );
      if (res.ok) router.refresh();
    } catch {
      // Silently fail
    } finally {
      setIsAdvancing(false);
    }
  };

  const getNextStage = (): string | null => {
    const status = timeline.enisaStatus;
    if (status === 'early_warning_pending') return 'early_warning';
    if (status === 'early_warning_sent') return 'notification';
    if (status === 'notification_pending') return 'notification';
    if (status === 'notification_sent') return 'final_report';
    if (status === 'final_report_pending') return 'final_report';
    return null;
  };

  const nextStage = getNextStage();

  if (isNotStarted) {
    return (
      <div className="text-center">
        <p className="mb-4 text-sm text-muted-foreground">
          {t('enisaNotStarted')}
        </p>
        <button
          onClick={handleInitiate}
          disabled={isInitiating}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {isInitiating
            ? t('initiating')
            : t('initiateEnisaNotification')}
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Discovered at */}
      <p className="text-xs text-muted-foreground">
        {t('discoveredAt')}:{' '}
        {new Date(timeline.discoveredAt).toLocaleString()}
      </p>

      {/* Timeline stages */}
      <div className="relative">
        {/* Connecting line */}
        <div className="absolute left-[15px] top-8 h-[calc(100%-64px)] w-0.5 bg-muted" />

        <div className="space-y-6">
          {timeline.stages.map((stage, index) => {
            const deadlineLabel =
              stage.hoursFromDiscovery < 48
                ? `${stage.hoursFromDiscovery}h`
                : `${stage.hoursFromDiscovery / 24}d`;

            const isNextAction = nextStage === stage.stage;

            return (
              <div key={stage.stage} className="relative flex gap-4">
                {/* Status indicator */}
                <div
                  className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-medium ${
                    stage.isComplete
                      ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                      : stage.isOverdue
                        ? 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'
                        : isNextAction
                          ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                          : 'bg-gray-100 text-gray-400 dark:bg-gray-800'
                  }`}
                >
                  {stage.isComplete ? (
                    <svg
                      className="h-4 w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  ) : (
                    index + 1
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 pb-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-medium">{stage.label}</h4>
                      <p className="text-xs text-muted-foreground">
                        {t('deadline')}: {deadlineLabel} {t('fromDiscovery')}
                        {' - '}
                        {new Date(stage.deadline).toLocaleString()}
                      </p>
                    </div>

                    {stage.isComplete && stage.completedAt && (
                      <span className="text-xs text-green-600 dark:text-green-400">
                        {new Date(stage.completedAt).toLocaleString()}
                      </span>
                    )}

                    {stage.isOverdue && !stage.isComplete && (
                      <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-medium text-red-700 dark:bg-red-900/30 dark:text-red-400">
                        {t('overdue')}
                      </span>
                    )}
                  </div>

                  {/* Countdown for pending stages */}
                  {!stage.isComplete && (
                    <div className="mt-1">
                      <CountdownDisplay deadline={stage.deadline} />
                    </div>
                  )}

                  {/* Action button for next stage */}
                  {isNextAction && (
                    <button
                      onClick={() => handleAdvance(stage.stage)}
                      disabled={isAdvancing}
                      className={`mt-2 inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50 ${
                        stage.isOverdue
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-primary hover:bg-primary/90'
                      }`}
                    >
                      {isAdvancing
                        ? t('submitting')
                        : `${t('submit')} ${stage.label}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Completion message */}
      {timeline.enisaStatus === 'final_report_sent' ||
      timeline.enisaStatus === 'completed' ? (
        <div className="rounded-lg bg-green-50 p-4 dark:bg-green-900/10">
          <p className="text-sm font-medium text-green-700 dark:text-green-400">
            {t('enisaCompleted')}
          </p>
        </div>
      ) : null}
    </div>
  );
}

function CountdownDisplay({ deadline }: { deadline: string }) {
  const now = new Date();
  const deadlineDate = new Date(deadline);
  const diffMs = deadlineDate.getTime() - now.getTime();

  if (diffMs <= 0) return null;

  const hours = Math.floor(diffMs / (1000 * 60 * 60));
  const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

  if (hours > 48) {
    const days = Math.floor(hours / 24);
    return (
      <span className="text-xs text-muted-foreground">
        {days}d {hours % 24}h remaining
      </span>
    );
  }

  return (
    <span
      className={`text-xs ${hours < 4 ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}
    >
      {hours}h {minutes}m remaining
    </span>
  );
}
