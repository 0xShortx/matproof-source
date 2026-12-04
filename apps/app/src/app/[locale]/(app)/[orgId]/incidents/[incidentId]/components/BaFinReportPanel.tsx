'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { format, differenceInHours, differenceInDays, addHours, addDays } from 'date-fns';
import { useAction } from 'next-safe-action/hooks';
import { toast } from 'sonner';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@matproof/ui/dialog';
import { Loader2, Sparkles, Copy, Check } from 'lucide-react';
import { generateIncidentReportAction } from '@/actions/incidents/generate-incident-report';
import { markBafinReportSubmittedAction } from '@/actions/incidents/mark-bafin-report-submitted';

type ReportStage = 'initial' | 'intermediate' | 'final';

interface BaFinReportPanelProps {
  incident: any;
  orgId: string;
}

export function BaFinReportPanel({ incident, orgId }: BaFinReportPanelProps) {
  const t = useTranslations('incidentManagement');
  const now = new Date();
  const detectedAt = incident.detectedAt ? new Date(incident.detectedAt) : null;
  const resolvedAt = incident.resolvedAt ? new Date(incident.resolvedAt) : null;

  const [openReport, setOpenReport] = useState<{ stage: ReportStage; text: string; mode: string } | null>(null);
  const [generatingStage, setGeneratingStage] = useState<ReportStage | null>(null);
  const generate = useAction(generateIncidentReportAction, {
    onSuccess: ({ data }) => {
      setGeneratingStage(null);
      if (data?.report) setOpenReport({ stage: data.stage as ReportStage, text: data.report, mode: data.model });
    },
    onError: () => {
      setGeneratingStage(null);
      toast.error('Could not generate the report. Please try again.');
    },
  });
  const runGenerate = (stage: ReportStage) => {
    setGeneratingStage(stage);
    generate.execute({ incidentId: incident.id, stage });
  };

  const [submittingStage, setSubmittingStage] = useState<ReportStage | null>(null);
  const markSubmitted = useAction(markBafinReportSubmittedAction, {
    onSuccess: () => {
      setSubmittingStage(null);
      toast.success(t('bafinSubmission.markSubmittedSuccess'));
    },
    onError: ({ error }) => {
      setSubmittingStage(null);
      // Ordering and double-submission are rejected server-side with a specific
      // message; showing it beats a generic failure toast.
      toast.error(error?.serverError ?? 'Could not record the submission.');
    },
  });
  const runMarkSubmitted = (stage: ReportStage) => {
    setSubmittingStage(stage);
    markSubmitted.execute({ incidentId: incident.id, stage });
  };

  if (!detectedAt) {
    return (
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
        <h3 className="mb-2 text-sm font-medium">{t('bafinReport')}</h3>
        <p className="text-xs text-muted-foreground">
          {t('setDetectionTime')}
        </p>
      </div>
    );
  }

  const deadlines = [
    {
      stage: 'initial' as ReportStage,
      label: t('initialDue'),
      due: addHours(detectedAt, 4),
      submitted: incident.bafinInitialReportAt ? new Date(incident.bafinInitialReportAt) : null,
    },
    {
      stage: 'intermediate' as ReportStage,
      label: t('intermediateDue'),
      due: addHours(detectedAt, 72),
      submitted: incident.bafinIntermediateReportAt ? new Date(incident.bafinIntermediateReportAt) : null,
    },
    {
      stage: 'final' as ReportStage,
      label: t('finalDue'),
      due: resolvedAt ? addDays(resolvedAt, 30) : null,
      submitted: incident.bafinFinalReportAt ? new Date(incident.bafinFinalReportAt) : null,
    },
  ];

  return (
    <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
      <h3 className="mb-3 text-sm font-medium">{t('bafinReport')}</h3>

      {incident.bafinReferenceNumber && (
        <p className="mb-3 text-xs text-muted-foreground">
          {t('ref')}: {incident.bafinReferenceNumber}
        </p>
      )}

      <div className="space-y-3">
        {deadlines.map((deadline) => {
          if (!deadline.due) {
            return (
              <div key={deadline.label} className="text-xs">
                <span className="font-medium">{deadline.label}</span>
                <p className="text-muted-foreground">{t('awaitingResolution')}</p>
              </div>
            );
          }

          const isOverdue = !deadline.submitted && now > deadline.due;
          const isApproaching = !deadline.submitted && !isOverdue && differenceInHours(deadline.due, now) < 2;
          const isOnTime = deadline.submitted || (!isOverdue && !isApproaching);

          const colorClass = deadline.submitted
            ? 'text-primary'
            : isOverdue
              ? 'text-destructive'
              : isApproaching
                ? 'text-warning-foreground'
                : 'text-muted-foreground';

          return (
            <div key={deadline.label} className="text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium">{deadline.label}</span>
                <span className={`font-medium ${colorClass}`}>
                  {deadline.submitted
                    ? t('submitted')
                    : isOverdue
                      ? t('overdue')
                      : isApproaching
                        ? t('approaching')
                        : t('onTrack')}
                </span>
              </div>
              <p className="text-muted-foreground">
                {deadline.submitted
                  ? `Submitted ${format(deadline.submitted, 'PPp')}`
                  : `Due ${format(deadline.due, 'PPp')}`}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs"
                  disabled={generate.status === 'executing'}
                  onClick={() => runGenerate(deadline.stage)}
                >
                  {generatingStage === deadline.stage ? (
                    <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                  ) : (
                    <Sparkles className="mr-1.5 h-3 w-3" />
                  )}
                  Draft report
                </Button>
                {/* Drafting a report is not filing it. Without this the
                    submission timestamps had no writer at all, so every
                    deadline stayed pending forever even after the firm had
                    actually reported. */}
                {!deadline.submitted && (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs"
                    disabled={markSubmitted.status === 'executing'}
                    onClick={() => runMarkSubmitted(deadline.stage)}
                  >
                    {submittingStage === deadline.stage ? (
                      <Loader2 className="mr-1.5 h-3 w-3 animate-spin" />
                    ) : (
                      <Check className="mr-1.5 h-3 w-3" />
                    )}
                    {t('bafinSubmission.markSubmitted')}
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={!!openReport} onOpenChange={(o) => !o && setOpenReport(null)}>
        {/* flex-col + min-h-0 on the body is what actually makes the report
            scrollable. `overflow-y-auto` alone does nothing here: a flex item
            defaults to min-height:auto, so the body grew to its content height
            and the parent's overflow-hidden simply clipped it — the report was
            unreadable past the fold with no way to scroll. */}
        <DialogContent className="flex max-h-[85vh] max-w-2xl flex-col overflow-hidden">
          <DialogHeader className="shrink-0">
            <DialogTitle className="capitalize">{openReport?.stage} report — DORA Art. 19</DialogTitle>
            <DialogDescription>
              AI-drafted from this incident, grounded in RTS 2025/301
              {openReport?.mode ? ` · ${openReport.mode}` : ''}. Review before submitting to the competent authority.
            </DialogDescription>
          </DialogHeader>
          <div className="flex shrink-0 justify-end">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => {
                if (openReport?.text) {
                  void navigator.clipboard.writeText(openReport.text);
                  toast.success('Report copied');
                }
              }}
            >
              <Copy className="mr-1.5 h-3.5 w-3.5" /> Copy
            </Button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto whitespace-pre-wrap rounded-md border bg-muted/30 p-4 text-sm">
            {openReport?.text}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
