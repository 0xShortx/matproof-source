'use client';

import { Link } from '@/i18n/navigation';
import type { Checklist, ChecklistStepId } from '@/lib/getting-started/checklist';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@matproof/ui/card';
import { Progress } from '@matproof/ui/progress';
import {
  CheckCircle2,
  ChevronRight,
  Circle,
  FileCheck2,
  Globe,
  type LucideIcon,
  MessageSquareText,
  Plug,
  UserPlus,
  X,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

const dismissKey = (orgId: string) => `getting-started-dismissed:${orgId}`;

const STEP_ICONS: Record<ChecklistStepId, LucideIcon> = {
  policies: FileCheck2,
  trustPortal: Globe,
  questionnaire: MessageSquareText,
  identity: Plug,
  invite: UserPlus,
};

/**
 * Getting-started checklist on the frameworks landing page.
 * Steps are computed on the server from real data (lib/getting-started).
 * Pattern ported from upstream TrustPortalGettingStarted + the Nudge Center:
 * the dismissal lives in localStorage, and it is only offered once all 5
 * steps are done, so a new user cannot hide the path to value by accident.
 * Steps 1-3 need no integration; the identity step is optional.
 */
export function GettingStartedChecklist({
  organizationId,
  checklist,
}: {
  organizationId: string;
  checklist: Checklist;
}) {
  const t = useTranslations('gettingStarted');
  const [mounted, setMounted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      setDismissed(window.localStorage.getItem(dismissKey(organizationId)) === '1');
    } catch {
      // Storage blocked: keep showing the checklist.
    }
  }, [organizationId]);

  if (!mounted || (checklist.allDone && dismissed)) return null;

  const dismiss = () => {
    try {
      window.localStorage.setItem(dismissKey(organizationId), '1');
    } catch {
      // ignore
    }
    setDismissed(true);
  };

  const percent = Math.round((checklist.completed / checklist.total) * 100);
  // The optional step is never pushed as "next" while a required one is open.
  const nextStep =
    checklist.steps.find((s) => !s.done && !s.optional) ?? checklist.steps.find((s) => !s.done);

  const label = (id: string, values?: Record<string, string | number>) => {
    if (id === 'identity' && !values?.provider) return t('steps.identityOther.title');
    return t(`steps.${id}.title`, values ?? {});
  };

  return (
    <Card className="mx-auto w-full max-w-[1200px]" data-testid="getting-started-checklist">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <CardTitle className="text-base">
              {checklist.allDone ? t('doneTitle') : t('title')}
            </CardTitle>
            <CardDescription>
              {t('progress', { completed: checklist.completed, total: checklist.total })}
            </CardDescription>
          </div>
          {checklist.allDone && (
            <button
              type="button"
              onClick={dismiss}
              aria-label={t('dismiss')}
              className="rounded-md p-1 opacity-70 transition-opacity hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Progress value={percent} className="mt-3 h-2" aria-label={t('progressLabel')} />
      </CardHeader>
      <CardContent className="pt-0">
        <ol className="divide-y">
          {checklist.steps.map((step) => {
            const isNext = step.id === nextStep?.id;
            const StepIcon = STEP_ICONS[step.id];
            return (
              <li key={step.id}>
                <Link
                  href={step.href}
                  className={`flex items-center gap-3 py-2.5 text-sm transition-colors hover:text-primary ${
                    step.done ? 'text-muted-foreground' : ''
                  }`}
                >
                  {step.done ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" aria-label={t('doneLabel')} />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  )}
                  <StepIcon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
                  <span className="flex-1">
                    <span className={step.done ? 'line-through' : isNext ? 'font-medium' : ''}>
                      {label(step.id, step.values)}
                    </span>
                    {step.optional && !step.done && (
                      <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                        {t('optional')}
                      </span>
                    )}
                    {!step.done && isNext && (
                      <span className="block text-xs text-muted-foreground">
                        {t(`steps.${step.id}.hint`, step.values ?? {})}
                      </span>
                    )}
                  </span>
                  {!step.done && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </Link>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}
