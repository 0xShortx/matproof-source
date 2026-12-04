'use client';

import { trackEvent } from '@/utils/tracking';
import {
  ArrowRight,
  CheckCircle2,
  FileCheck2,
  Globe,
  Loader2,
  type LucideIcon,
  MessageSquareText,
  XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getFirstResults, type FirstResults as FirstResultsData } from '../actions/get-first-results';

const POLL_INTERVAL_MS = 3000;
/** Stop polling after this; the daily run and the task pages carry on. */
const POLL_TIMEOUT_MS = 3 * 60 * 1000;
const VISIBLE_CHECKS = 8;
/**
 * Task-scoped checks (which move the readiness score) finish a little after
 * the aggregate run, so keep refreshing for a short while after it is done.
 */
const SETTLE_MS = 30 * 1000;

interface FirstResultsProps {
  organizationId: string;
  /** False until the legal checkbox is ticked: a card finishes onboarding. */
  canStart: boolean;
  /** Finish onboarding, then open this in-app path. */
  onStart: (path: string) => void;
}

/** First results with no integration (plan-activation-2026-11-21.md, A3). */
function noIntegrationCards(organizationId: string): Array<{
  id: string;
  title: string;
  description: string;
  path: string;
  icon: LucideIcon;
}> {
  return [
    {
      id: 'questionnaire',
      title: 'Answer a sample questionnaire',
      description: '20 common supplier security questions, answered from your policies.',
      path: `/${organizationId}/questionnaire`,
      icon: MessageSquareText,
    },
    {
      id: 'trust-portal',
      title: 'Turn on your trust portal',
      description: 'One page for customers to see your security status and request documents.',
      path: `/${organizationId}/trust?tab=portal-settings`,
      icon: Globe,
    },
    {
      id: 'policies',
      title: 'Review and publish your policies',
      description: 'Your policies are generated now. Review them and publish them in one click.',
      path: `/${organizationId}/policies`,
      icon: FileCheck2,
    },
  ];
}

/**
 * The "first results" screen: shows the automatic check run that starts right
 * after the OAuth connect, then a readiness score from the org's tasks.
 */
export function FirstResults({ organizationId, canStart, onStart }: FirstResultsProps) {
  const [data, setData] = useState<FirstResultsData | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const startedAt = useRef(Date.now());
  const trackedPass = useRef(false);
  const doneAt = useRef<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const poll = async () => {
      try {
        const result = await getFirstResults({ organizationId });
        if (cancelled) return;
        if (result?.data) setData(result.data);
        const stillRunning = !result?.data || result.data.runStatus === 'running';
        if (result?.data?.runStatus === 'done' && doneAt.current === null) {
          doneAt.current = Date.now();
        }
        const settling = doneAt.current !== null && Date.now() - doneAt.current < SETTLE_MS;
        if (
          (stillRunning || settling) &&
          Date.now() - startedAt.current < POLL_TIMEOUT_MS
        ) {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        } else if (stillRunning) {
          setTimedOut(true);
        }
      } catch {
        if (!cancelled && Date.now() - startedAt.current < POLL_TIMEOUT_MS) {
          timer = setTimeout(poll, POLL_INTERVAL_MS);
        }
      }
    };

    poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [organizationId]);

  // PostHog funnel: first_check_passed, once per org.
  useEffect(() => {
    if (!data || data.passedCount === 0 || trackedPass.current) return;
    trackedPass.current = true;
    const key = `first-check-passed-${organizationId}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, '1');
    } catch {
      // Storage blocked: still send the event once for this mount.
    }
    trackEvent('first_check_passed', {
      event_category: 'onboarding',
      organization_id: organizationId,
      passed_count: data.passedCount,
      failed_count: data.failedCount,
      providers: data.connections.map((c) => c.providerSlug),
    });
  }, [data, organizationId]);

  if (!data) {
    return (
      <div className="flex items-center gap-3 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        Loading your results...
      </div>
    );
  }

  const providerNames = data.connections.map((c) => c.providerName).join(', ');
  const readiness = data.readiness;

  return (
    <div className="flex flex-col gap-6" data-testid="onboarding-first-results">
      {data.connections.length === 0 ? (
        <div className="flex flex-col gap-3" data-testid="onboarding-no-integration-cards">
          <p className="text-muted-foreground">
            Start with one of these. None of them needs a connection. You can connect systems
            later under Integrations.
          </p>
          <div className="grid gap-3 md:grid-cols-3">
            {noIntegrationCards(organizationId).map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  trackEvent('onboarding_first_value_card', {
                    event_category: 'onboarding',
                    organization_id: organizationId,
                    card: card.id,
                  });
                  onStart(card.path);
                }}
                disabled={!canStart}
                className="flex flex-col gap-2 rounded-lg border p-4 text-left transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                data-testid={`onboarding-card-${card.id}`}
              >
                <card.icon className="h-5 w-5 text-primary" />
                <span className="font-medium">{card.title}</span>
                <span className="text-sm text-muted-foreground">{card.description}</span>
                <span className="mt-auto flex items-center gap-1 text-sm font-medium text-primary">
                  Start <ArrowRight className="h-4 w-4" />
                </span>
              </button>
            ))}
          </div>
          {!canStart && (
            <p className="text-xs text-muted-foreground">
              Accept the terms below to start.
            </p>
          )}
        </div>
      ) : data.runStatus === 'running' && !timedOut ? (
        <div className="flex items-center gap-3 rounded-lg border p-4">
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" />
          <div>
            <p className="font-medium">Running checks on {providerNames}</p>
            <p className="text-sm text-muted-foreground">This usually takes under a minute.</p>
          </div>
        </div>
      ) : data.runStatus === 'running' ? (
        <p className="text-muted-foreground">
          Your checks on {providerNames} take longer than usual. The results appear on your tasks
          as soon as they finish.
        </p>
      ) : (
        <div className="flex flex-col gap-3 rounded-lg border p-4">
          <p className="text-lg font-semibold">
            {data.passedCount} passed, {data.failedCount} to fix
          </p>
          <ul className="flex flex-col gap-1.5">
            {data.checks.slice(0, VISIBLE_CHECKS).map((check, index) => (
              <li key={`${check.title}-${index}`} className="flex items-start gap-2 text-sm">
                {check.passed ? (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                ) : (
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                )}
                <span>{check.title}</span>
              </li>
            ))}
          </ul>
          {data.checks.length > VISIBLE_CHECKS && (
            <p className="text-xs text-muted-foreground">
              And {data.checks.length - VISIBLE_CHECKS} more. Passing checks are saved as evidence
              on the related tasks.
            </p>
          )}
        </div>
      )}

      <div className="flex items-end gap-4">
        <p className="text-5xl font-bold tabular-nums">{readiness.percent}%</p>
        <div className="pb-1 text-sm text-muted-foreground">
          <p className="font-medium text-foreground">Readiness</p>
          <p>
            {readiness.doneTasks} of {readiness.totalTasks} tasks done
            {readiness.automatedDoneTasks > 0 &&
              `, ${readiness.automatedDoneTasks} by your connection`}
          </p>
        </div>
      </div>
    </div>
  );
}
