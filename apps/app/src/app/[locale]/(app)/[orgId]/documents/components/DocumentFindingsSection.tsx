'use client';

import { useFindingActions, useFormTypeFindings } from '@/hooks/use-findings-api';
import { FindingStatus } from '@db';
import { AlertTriangle, ChevronDown, ChevronUp, FileWarning, Loader2 } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { meetingSubTypeValues, type EvidenceFormType } from '../forms';

const INITIAL_DISPLAY_COUNT = 5;
const MEETING_SUB_TYPES = meetingSubTypeValues;

const STATUS_ORDER: Record<string, number> = {
  open: 0,
  needs_revision: 1,
  ready_for_review: 2,
  closed: 3,
};

interface DocumentFinding {
  id: string;
  status: FindingStatus;
  content: string;
  revisionNote: string | null;
  createdAt: string;
  updatedAt: string;
  evidenceSubmission?: { formType: string } | null;
  createdBy?: { user: { name: string; email: string } };
}

interface DocumentFindingsSectionProps {
  formType: EvidenceFormType;
  isAuditor: boolean;
  isPlatformAdmin: boolean;
  isAdminOrOwner: boolean;
}

const STATUS_LABELS: Record<string, string> = {
  open: 'Open',
  needs_revision: 'Needs Revision',
  ready_for_review: 'Ready for Review',
  closed: 'Closed',
};

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-destructive/10 text-destructive',
  needs_revision: 'bg-destructive/10 text-destructive',
  ready_for_review: 'bg-warning/10 text-warning-foreground',
  closed: 'bg-primary/10 text-primary',
};

export function DocumentFindingsSection({
  formType,
  isAuditor,
  isPlatformAdmin,
  isAdminOrOwner,
}: DocumentFindingsSectionProps) {
  const isMeeting = formType === 'meeting';

  const { data, isLoading, error, mutate } = useFormTypeFindings(isMeeting ? null : formType);
  const { data: m0, isLoading: ml0, mutate: mm0 } = useFormTypeFindings(isMeeting ? MEETING_SUB_TYPES[0]! : null);
  const { data: m1, isLoading: ml1, mutate: mm1 } = useFormTypeFindings(isMeeting ? MEETING_SUB_TYPES[1]! : null);
  const { data: m2, isLoading: ml2, mutate: mm2 } = useFormTypeFindings(isMeeting ? MEETING_SUB_TYPES[2]! : null);
  const { data: mParent, isLoading: mlParent, mutate: mmParent } = useFormTypeFindings(isMeeting ? 'meeting' : null);

  const { updateFinding, deleteFinding } = useFindingActions();
  const [showAll, setShowAll] = useState(false);

  const allIsLoading = isMeeting ? ml0 || ml1 || ml2 || mlParent : isLoading;

  const mutateAll = useCallback(() => {
    if (isMeeting) {
      mm0(); mm1(); mm2(); mmParent();
    } else {
      mutate();
    }
  }, [isMeeting, mutate, mm0, mm1, mm2, mmParent]);

  const rawFindings = useMemo(() => {
    if (isMeeting) {
      return [
        ...(m0?.data || []),
        ...(m1?.data || []),
        ...(m2?.data || []),
        ...(mParent?.data || []),
      ];
    }
    return data?.data || [];
  }, [isMeeting, data, m0, m1, m2, mParent]);

  const sortedFindings = useMemo(() => {
    return [...rawFindings].sort((a: DocumentFinding, b: DocumentFinding) => {
      const statusDiff = (STATUS_ORDER[a.status] ?? 99) - (STATUS_ORDER[b.status] ?? 99);
      if (statusDiff !== 0) return statusDiff;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [rawFindings]);

  const visibleFindings = showAll ? sortedFindings : sortedFindings.slice(0, INITIAL_DISPLAY_COUNT);
  const hiddenCount = sortedFindings.length - visibleFindings.length;
  const canCreateFinding = isAuditor || isPlatformAdmin;
  const openFindingsCount = sortedFindings.filter(
    (f: DocumentFinding) => f.status === FindingStatus.open || f.status === FindingStatus.needs_revision,
  ).length;

  const handleDelete = useCallback(
    async (findingId: string) => {
      if (!confirm('Are you sure you want to delete this finding?')) return;
      try {
        await deleteFinding(findingId);
        toast.success('Finding deleted');
        mutateAll();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to delete finding');
      }
    },
    [deleteFinding, mutateAll],
  );

  if (allIsLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center py-8 text-destructive">
        <AlertTriangle className="h-5 w-5 mr-2" />
        <span>Failed to load findings</span>
      </div>
    );
  }

  if (!canCreateFinding && sortedFindings.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-border bg-card overflow-hidden">
      <div className="px-5 py-4 border-b border-border">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-md bg-muted">
              <FileWarning className="h-4 w-4 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Findings</h3>
              <p className="text-xs text-muted-foreground">Audit findings and issues requiring attention</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {openFindingsCount > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-destructive/10 border border-destructive/30">
                <div className="w-2 h-2 rounded-full bg-destructive" />
                <span className="text-xs font-medium text-destructive">
                  {openFindingsCount} requires action
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="p-5">
        {sortedFindings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <FileWarning className="h-10 w-10 mb-3 opacity-50" />
            <p className="text-sm">No findings for this document</p>
            {canCreateFinding && <p className="text-xs mt-1">Create a finding to flag an issue</p>}
          </div>
        ) : (
          <div className="space-y-2">
            {visibleFindings.map((finding: DocumentFinding) => (
              <div
                key={finding.id}
                className="rounded-md border border-border p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-sm px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider leading-none ${STATUS_COLORS[finding.status] ?? ''}`}
                  >
                    {STATUS_LABELS[finding.status] ?? finding.status}
                  </span>
                  {(isAuditor || isPlatformAdmin) && (
                    <button
                      onClick={() => handleDelete(finding.id)}
                      className="text-xs text-muted-foreground hover:text-destructive"
                    >
                      Delete
                    </button>
                  )}
                </div>
                <p className="text-sm">{finding.content}</p>
                {finding.revisionNote && (
                  <p className="text-xs text-muted-foreground">Note: {finding.revisionNote}</p>
                )}
              </div>
            ))}

            {sortedFindings.length > INITIAL_DISPLAY_COUNT && (
              <button
                className="w-full mt-2 text-sm text-muted-foreground hover:text-foreground flex items-center justify-center gap-1 py-2"
                onClick={() => setShowAll(!showAll)}
              >
                {showAll ? (
                  <><ChevronUp className="h-4 w-4" />Show less</>
                ) : (
                  <><ChevronDown className="h-4 w-4" />Show {hiddenCount} more</>
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
