'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

interface ConformityStep {
  id: string;
  title: string;
  completed: boolean;
  completedAt?: string | null;
  evidenceS3Key?: string | null;
  notes?: string | null;
}

interface ConformityStepRowProps {
  step: ConformityStep;
  aiSystemId: string;
  assessmentId: string;
  orgId: string;
}

export function ConformityStepRow({
  step,
  aiSystemId,
  assessmentId,
  orgId,
}: ConformityStepRowProps) {
  const [expanded, setExpanded] = useState(false);
  const [completed, setCompleted] = useState(step.completed);
  const [notes, setNotes] = useState(step.notes || '');
  const [isSaving, setIsSaving] = useState(false);
  const router = useRouter();
  const t = useTranslations('aiSystems');

  const handleToggleComplete = async () => {
    const newCompleted = !completed;
    setCompleted(newCompleted);
    setIsSaving(true);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/steps/${step.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ completed: newCompleted, notes }),
          credentials: 'include',
        },
      );

      if (res.ok) {
        router.refresh();
      } else {
        setCompleted(!newCompleted);
      }
    } catch {
      setCompleted(!newCompleted);
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveNotes = async () => {
    setIsSaving(true);
    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333'}/v1/ai-systems/${aiSystemId}/assessments/${assessmentId}/steps/${step.id}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          body: JSON.stringify({ completed, notes }),
          credentials: 'include',
        },
      );

      if (res.ok) {
        router.refresh();
      }
    } catch (error) {
      console.error('Failed to save notes:', error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-lg border">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 p-4 text-left hover:bg-muted/50"
      >
        <input
          type="checkbox"
          checked={completed}
          onChange={(e) => {
            e.stopPropagation();
            handleToggleComplete();
          }}
          disabled={isSaving}
          className="h-4 w-4 rounded border-border"
        />
        <div className="flex-1">
          <span
            className={`text-sm font-medium ${completed ? 'text-muted-foreground line-through' : ''}`}
          >
            {step.title}
          </span>
          {step.completedAt && (
            <span className="ml-2 text-xs text-muted-foreground">
              {t('conformityWorkflow.completedOn')}{' '}
              {new Date(step.completedAt).toLocaleDateString()}
            </span>
          )}
        </div>
        <svg
          className={`h-4 w-4 text-muted-foreground transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
        </svg>
      </button>

      {expanded && (
        <div className="border-t px-4 pb-4 pt-3">
          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted-foreground">
                {t('conformityWorkflow.notes')}
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('conformityWorkflow.notesPlaceholder')}
                rows={3}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            {step.evidenceS3Key && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18.375 12.739l-7.693 7.693a4.5 4.5 0 01-6.364-6.364l10.94-10.94A3 3 0 1119.5 7.372L8.552 18.32m.009-.01l-.01.01m5.699-9.941l-7.81 7.81a1.5 1.5 0 002.112 2.13" />
                </svg>
                <span>{t('conformityWorkflow.evidenceAttached')}</span>
              </div>
            )}

            <div className="flex justify-end">
              <button
                onClick={handleSaveNotes}
                disabled={isSaving}
                className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {isSaving ? t('conformityWorkflow.saving') : t('conformityWorkflow.saveNotes')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
