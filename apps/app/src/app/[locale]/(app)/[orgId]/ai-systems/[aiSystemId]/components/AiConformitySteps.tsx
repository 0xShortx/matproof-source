'use client';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Textarea,
} from '@matproof/ui';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { StepEvidenceUpload } from './StepEvidenceUpload';

// Shape mirrors what conformity-checklist-task writes to
// AiConformityAssessment.steps: { id, title, description, articleReference,
// evidenceRequired: string[], priority, completed, completedAt, notes?,
// evidenceS3Key? }.
interface AiConformityStep {
  id?: string;
  title: string;
  description?: string;
  articleReference?: string;
  evidenceRequired?: string[];
  priority?: 'critical' | 'high' | 'medium' | 'low';
  completed?: boolean;
  completedAt?: string | null;
  notes?: string | null;
}

interface AiConformityStepsProps {
  orgId: string;
  aiSystemId: string;
  assessmentId: string;
  steps: AiConformityStep[];
}

type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

const priorityStyles: Record<string, string> = {
  critical: 'bg-destructive/15 text-destructive border-destructive/30',
  high: 'bg-warning/15 text-warning-foreground border-warning/30',
  medium: 'bg-muted text-muted-foreground border-muted-foreground/20',
  low: 'bg-muted/50 text-muted-foreground border-muted-foreground/10',
};

const NOTES_DEBOUNCE_MS = 800;

export function AiConformitySteps({
  orgId,
  aiSystemId,
  assessmentId,
  steps: serverSteps,
}: AiConformityStepsProps) {
  const t = useTranslations('aiSystems.conformityChecklist');
  const router = useRouter();

  // Local mirror of the server steps so toggling a checkbox is
  // instant. We revert this on PATCH failure.
  const [steps, setSteps] = useState<AiConformityStep[]>(serverSteps);
  const [pending, setPending] = useState<Set<string>>(new Set());
  const [noteSaveStatus, setNoteSaveStatus] = useState<
    Record<string, SaveStatus>
  >({});

  // Debounce timers + the "saved" badge auto-clear timers, both keyed
  // by step id. Refs (not state) because changing them shouldn't
  // re-render.
  const noteDebounceTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const noteSavedClearTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';

  // Clean up timers on unmount so we don't leak in long-lived sessions.
  useEffect(() => {
    return () => {
      Object.values(noteDebounceTimers.current).forEach(clearTimeout);
      Object.values(noteSavedClearTimers.current).forEach(clearTimeout);
    };
  }, []);

  if (!Array.isArray(steps) || steps.length === 0) return null;

  const completedCount = steps.filter((s) => s.completed).length;
  const percent = Math.round((completedCount / steps.length) * 100);

  const patchStep = async (
    stepId: string,
    payload: Record<string, unknown>,
  ) => {
    const res = await fetch(
      `${apiBase}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/steps/${stepId}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Organization-Id': orgId,
        },
        credentials: 'include',
        body: JSON.stringify(payload),
      },
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  };

  const toggleStep = async (
    stepId: string | undefined,
    nextCompleted: boolean,
  ) => {
    if (!stepId) return;
    setSteps((prev) =>
      prev.map((s) =>
        s.id === stepId
          ? {
              ...s,
              completed: nextCompleted,
              completedAt: nextCompleted ? new Date().toISOString() : null,
            }
          : s,
      ),
    );
    setPending((p) => new Set([...p, stepId]));

    try {
      await patchStep(stepId, { completed: nextCompleted });
      router.refresh();
    } catch (err) {
      // Revert on failure
      setSteps((prev) =>
        prev.map((s) =>
          s.id === stepId
            ? {
                ...s,
                completed: !nextCompleted,
                completedAt: !nextCompleted ? new Date().toISOString() : null,
              }
            : s,
        ),
      );
      console.error('Failed to update conformity step', err);
    } finally {
      setPending((p) => {
        const next = new Set(p);
        next.delete(stepId);
        return next;
      });
    }
  };

  const onNotesChange = (stepId: string | undefined, value: string) => {
    if (!stepId) return;
    // Local mirror updates instantly so the textarea feels responsive.
    setSteps((prev) =>
      prev.map((s) => (s.id === stepId ? { ...s, notes: value } : s)),
    );

    // Reset any existing debounce/saved-clear timer for this step.
    if (noteDebounceTimers.current[stepId]) {
      clearTimeout(noteDebounceTimers.current[stepId]);
    }
    if (noteSavedClearTimers.current[stepId]) {
      clearTimeout(noteSavedClearTimers.current[stepId]);
    }

    noteDebounceTimers.current[stepId] = setTimeout(async () => {
      setNoteSaveStatus((s) => ({ ...s, [stepId]: 'saving' }));
      try {
        // Empty string → null on the server (DTO accepts both, but
        // null is the more honest "no notes" state).
        await patchStep(stepId, { notes: value === '' ? null : value });
        setNoteSaveStatus((s) => ({ ...s, [stepId]: 'saved' }));
        // Auto-clear the "Saved" badge after 2s so the UI doesn't
        // keep shouting at the user.
        noteSavedClearTimers.current[stepId] = setTimeout(() => {
          setNoteSaveStatus((s) => ({ ...s, [stepId]: 'idle' }));
        }, 2000);
      } catch (err) {
        setNoteSaveStatus((s) => ({ ...s, [stepId]: 'error' }));
        console.error('Failed to save conformity step notes', err);
      }
    }, NOTES_DEBOUNCE_MS);
  };

  return (
    <div className="space-y-4">
      {/* Progress strip */}
      <div>
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('progressLabel')}</span>
          <span className="font-medium">{percent}%</span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={t('progressLabel')}
          className="h-2 w-full rounded-full bg-muted"
        >
          <div
            className="h-2 rounded-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {t('itemsCompleted', { done: completedCount, total: steps.length })}
        </p>
      </div>

      {/* Accordion of steps */}
      <Accordion type="multiple" className="space-y-2">
        {steps.map((step, i) => {
          const id = step.id ?? `step_${i + 1}`;
          const isPending = pending.has(id);
          const noteStatus: SaveStatus = noteSaveStatus[id] ?? 'idle';
          return (
            <AccordionItem
              key={id}
              value={id}
              className="overflow-hidden rounded-md border-0 ring-1 ring-border"
            >
              <div className="flex items-stretch">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    void toggleStep(id, !step.completed);
                  }}
                  disabled={isPending}
                  aria-label={
                    step.completed ? t('markIncomplete') : t('markComplete')
                  }
                  className="flex items-center px-3 disabled:opacity-50"
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                      step.completed
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-muted-foreground/30 hover:border-primary'
                    }`}
                  >
                    {step.completed ? '✓' : ''}
                  </span>
                </button>
                <AccordionTrigger className="flex-1 px-3 py-3 hover:no-underline">
                  <div className="flex flex-1 items-start justify-between gap-3 text-left">
                    <p
                      className={`font-medium leading-tight ${
                        step.completed
                          ? 'text-muted-foreground line-through'
                          : ''
                      }`}
                    >
                      {step.title}
                    </p>
                    <div className="flex flex-shrink-0 items-center gap-2">
                      {step.articleReference && (
                        <span className="text-xs text-muted-foreground">
                          {step.articleReference}
                        </span>
                      )}
                      {step.priority && (
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                            priorityStyles[step.priority] ?? priorityStyles.medium
                          }`}
                        >
                          {t(`priority.${step.priority}`)}
                        </span>
                      )}
                    </div>
                  </div>
                </AccordionTrigger>
              </div>
              <AccordionContent className="px-3">
                {step.description && (
                  <p className="text-sm text-muted-foreground">
                    {step.description}
                  </p>
                )}
                {Array.isArray(step.evidenceRequired) &&
                  step.evidenceRequired.length > 0 && (
                    <div className="mt-3">
                      <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                        {t('evidenceRequired')}
                      </p>
                      <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
                        {step.evidenceRequired.map((e, j) => (
                          <li key={j}>{e}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                {/* Notes textarea — debounced PATCH on change. */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between">
                    <label
                      htmlFor={`notes-${id}`}
                      className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground"
                    >
                      {t('notesLabel')}
                    </label>
                    <span
                      aria-live="polite"
                      role={noteStatus === 'error' ? 'alert' : undefined}
                      className={`text-[10px] ${
                        noteStatus === 'error'
                          ? 'text-destructive'
                          : 'text-muted-foreground'
                      }`}
                    >
                      {noteStatus === 'saving' && t('notesSaving')}
                      {noteStatus === 'saved' && t('notesSaved')}
                      {noteStatus === 'error' && t('notesError')}
                    </span>
                  </div>
                  <Textarea
                    id={`notes-${id}`}
                    value={step.notes ?? ''}
                    onChange={(e) => onNotesChange(id, e.target.value)}
                    placeholder={t('notesPlaceholder')}
                    autoComplete="off"
                    rows={3}
                    className="resize-y"
                  />
                </div>

                {/* Evidence uploads */}
                <StepEvidenceUpload
                  orgId={orgId}
                  aiSystemId={aiSystemId}
                  assessmentId={assessmentId}
                  stepId={id}
                />
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </div>
  );
}
