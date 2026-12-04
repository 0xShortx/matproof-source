'use client';

import { useState } from 'react';
import {
  Badge,
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@matproof/ui';
import { useQuestionnaireTemplate } from '@/hooks/use-csrd';
import type { CsrdQuestionnaire } from '@/hooks/use-csrd';

const TYPE_LABELS: Record<string, string> = {
  tier1_screening: 'Tier 1 Pre-Screening',
  vsme_basic: 'VSME Basic Module',
  full_due_diligence: 'Full Due Diligence',
  climate_specific: 'Climate & GHG Deep Dive',
};

const STATUS_VARIANT: Record<string, 'default' | 'secondary' | 'destructive' | 'outline'> = {
  draft: 'outline',
  sent: 'secondary',
  in_progress: 'secondary',
  submitted: 'default',
  reviewed: 'default',
  overdue: 'destructive',
};

function StatusBadge({ status }: { status: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status] ?? 'outline'}>
      {status.replace(/_/g, ' ')}
    </Badge>
  );
}

function AnswerCell({ response }: { response: CsrdQuestionnaire['responses'] extends (infer R)[] | undefined ? R : never }) {
  if (!response) return <span className="text-muted-foreground">—</span>;
  const r = response as {
    questionType: string;
    answerBoolean: boolean | null;
    answerNumeric: number | null;
    answerText: string | null;
    answerOptions: string[] | null;
    status: string;
  };

  if (r.status === 'pending') {
    return <span className="text-xs text-muted-foreground italic">Not answered</span>;
  }

  if (r.questionType === 'boolean') {
    return (
      <span className={r.answerBoolean ? 'text-green-600 font-medium' : 'text-red-600 font-medium'}>
        {r.answerBoolean ? 'Yes' : 'No'}
      </span>
    );
  }
  if (r.questionType === 'numeric' && r.answerNumeric !== null) {
    return <span className="font-medium">{r.answerNumeric.toLocaleString()}</span>;
  }
  if ((r.questionType === 'select' || r.questionType === 'multiselect') && r.answerOptions) {
    return <span>{r.answerOptions.join(', ')}</span>;
  }
  if (r.answerText) {
    return <span className="line-clamp-2 text-sm">{r.answerText}</span>;
  }
  return <span className="text-muted-foreground">—</span>;
}

interface Props {
  questionnaire: CsrdQuestionnaire;
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function QuestionnaireResponsesSheet({ questionnaire, orgId, open, onOpenChange }: Props) {
  const { data: templateResponse } = useQuestionnaireTemplate(
    open ? questionnaire.questionnaireType : null,
    { organizationId: orgId },
  );
  const template = templateResponse?.data;

  const responses = questionnaire.responses ?? [];
  const responseMap = Object.fromEntries(responses.map((r) => [r.questionKey, r]));

  const answeredCount = responses.filter((r) => r.status !== 'pending').length;
  const totalCount = template?.questions.length ?? responses.length;
  const completionPct = totalCount > 0 ? Math.round((answeredCount / totalCount) * 100) : 0;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle>{TYPE_LABELS[questionnaire.questionnaireType] ?? questionnaire.questionnaireType}</SheetTitle>
          <SheetDescription className="flex items-center gap-3 flex-wrap">
            <StatusBadge status={questionnaire.status} />
            <span className="text-muted-foreground">FY{questionnaire.reportingYear}</span>
            {questionnaire.sentToEmail && (
              <span className="text-muted-foreground">→ {questionnaire.sentToEmail}</span>
            )}
            {questionnaire.dueDate && (
              <span className="text-muted-foreground">
                Due: {new Date(questionnaire.dueDate).toLocaleDateString()}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>

        {/* Completion bar */}
        <div className="mb-6">
          <div className="flex justify-between text-xs text-muted-foreground mb-1">
            <span>{answeredCount} of {totalCount} questions answered</span>
            <span>{completionPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Question list */}
        {template ? (
          <div className="space-y-0 divide-y divide-border">
            {template.questions.map((q, i) => {
              const response = responseMap[q.key];
              return (
                <div key={q.key} className="py-3 grid grid-cols-[1.5rem_1fr_auto] gap-3 items-start">
                  <span className="text-xs text-muted-foreground pt-0.5 tabular-nums">{i + 1}</span>
                  <div className="space-y-0.5">
                    <p className="text-sm leading-snug">{q.text}</p>
                    <p className="text-xs text-muted-foreground">{q.esrsRef}</p>
                  </div>
                  <div className="text-right min-w-[6rem]">
                    {response ? (
                      <AnswerCell response={response} />
                    ) : (
                      <span className="text-xs text-muted-foreground italic">—</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-0 divide-y divide-border">
            {responses.map((r, i) => (
              <div key={r.questionKey} className="py-3 grid grid-cols-[1.5rem_1fr_auto] gap-3 items-start">
                <span className="text-xs text-muted-foreground pt-0.5 tabular-nums">{i + 1}</span>
                <div className="space-y-0.5">
                  <p className="text-sm leading-snug">{r.questionText}</p>
                  <p className="text-xs text-muted-foreground">{r.esrsRef}</p>
                </div>
                <div className="text-right min-w-[6rem]">
                  <AnswerCell response={r} />
                </div>
              </div>
            ))}
          </div>
        )}

        {responses.length === 0 && !template && (
          <p className="text-center text-muted-foreground py-12 text-sm">
            No responses yet. The supplier hasn&apos;t started filling in the questionnaire.
          </p>
        )}
      </SheetContent>
    </Sheet>
  );
}
