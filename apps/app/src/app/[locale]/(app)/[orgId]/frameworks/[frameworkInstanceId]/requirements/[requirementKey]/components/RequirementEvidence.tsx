'use client';

import type { EvidenceLink, EvidenceSubmission, Control, Member, User } from '@db';
import { Badge } from '@matproof/ui/badge';
import { FileText, Link2, Clock, CheckCircle2, XCircle } from 'lucide-react';

type EvidenceLinkWithRelations = EvidenceLink & {
  evidenceSubmission: Pick<EvidenceSubmission, 'id' | 'formType' | 'status' | 'submittedAt'> & {
    submittedBy: Pick<Member, 'id'> & {
      user: Pick<User, 'name' | 'email'>;
    };
  };
  control: Pick<Control, 'id' | 'name'>;
  linkedBy: Pick<Member, 'id'> & {
    user: Pick<User, 'name' | 'email'>;
  };
};

interface RequirementEvidenceProps {
  evidenceLinks: EvidenceLinkWithRelations[];
}

const formTypeLabels: Record<string, string> = {
  board_meeting: 'Board Meeting',
  it_leadership_meeting: 'IT Leadership Meeting',
  risk_committee_meeting: 'Risk Committee Meeting',
  meeting: 'Meeting Minutes',
  access_request: 'Access Request',
  whistleblower_report: 'Whistleblower Report',
  penetration_test: 'Penetration Test',
  rbac_matrix: 'RBAC Matrix',
  infrastructure_inventory: 'Infrastructure Inventory',
  employee_performance_evaluation: 'Employee Performance Evaluation',
};

const statusConfig = {
  approved: {
    label: 'Approved',
    icon: CheckCircle2,
    className: 'bg-primary/10 text-primary',
  },
  pending: {
    label: 'Pending',
    icon: Clock,
    className: 'bg-warning/10 text-warning-foreground',
  },
  rejected: {
    label: 'Rejected',
    icon: XCircle,
    className: 'bg-destructive/10 text-destructive',
  },
};

export function RequirementEvidence({ evidenceLinks }: RequirementEvidenceProps) {
  const approvedCount = evidenceLinks.filter(
    (l) => l.evidenceSubmission.status === 'approved',
  ).length;
  const pendingCount = evidenceLinks.filter(
    (l) => l.evidenceSubmission.status === 'pending',
  ).length;

  return (
    <div className="space-y-4">
      <div className="border-muted flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-medium">Evidence</h2>
          <span className="text-muted-foreground bg-muted/50 rounded-xs px-2 py-1 text-xs tabular-nums">
            {evidenceLinks.length}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {approvedCount > 0 && (
            <Badge variant="outline" className="text-primary border-primary/30 bg-primary/10">
              {approvedCount} approved
            </Badge>
          )}
          {pendingCount > 0 && (
            <Badge variant="outline" className="text-warning-foreground border-warning/30 bg-warning/10">
              {pendingCount} pending
            </Badge>
          )}
        </div>
      </div>

      {evidenceLinks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-muted-foreground/25 bg-muted/10 py-8">
          <FileText className="mb-2 h-8 w-8 text-muted-foreground/50" />
          <p className="text-sm text-muted-foreground">No evidence linked to this requirement yet</p>
          <p className="mt-1 text-xs text-muted-foreground/70">
            Link evidence from the Evidence section to prove implementation
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {evidenceLinks.map((link) => {
            const config = statusConfig[link.evidenceSubmission.status] || statusConfig.pending;
            const StatusIcon = config.icon;

            return (
              <div
                key={link.id}
                className="flex items-center justify-between rounded-lg border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/30"
              >
                <div className="flex items-center gap-3">
                  <Link2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium">
                        {formTypeLabels[link.evidenceSubmission.formType] ||
                          link.evidenceSubmission.formType}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${config.className}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                      <span>
                        Submitted{' '}
                        {new Date(link.evidenceSubmission.submittedAt).toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                      <span>by {link.evidenceSubmission.submittedBy.user.name || link.evidenceSubmission.submittedBy.user.email}</span>
                      {link.note && (
                        <>
                          <span className="text-muted-foreground/50">|</span>
                          <span className="italic">{link.note}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground">
                  {link.control.name}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
