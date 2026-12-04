'use client';

import type { EvidenceLink, EvidenceSubmission, Member, User, RequirementMap, FrameworkEditorRequirement } from '@db';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { FileText, Link2, Clock, CheckCircle2, XCircle, Trash2 } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { toast } from 'sonner';
import { deleteEvidenceLinkAction } from '../actions/evidence-link-actions';

type EvidenceLinkWithRelations = EvidenceLink & {
  evidenceSubmission: Pick<EvidenceSubmission, 'id' | 'formType' | 'status' | 'submittedAt' | 'category'> & {
    submittedBy: Pick<Member, 'id'> & {
      user: Pick<User, 'name' | 'email'>;
    };
  };
  requirementMap: (Pick<RequirementMap, 'id'> & {
    requirement: Pick<FrameworkEditorRequirement, 'id' | 'name' | 'identifier'>;
  }) | null;
  linkedBy: Pick<Member, 'id'> & {
    user: Pick<User, 'name' | 'email'>;
  };
};

interface EvidenceLinksTableProps {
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

const categoryLabels: Record<string, { label: string; className: string }> = {
  documentation: { label: 'Documentation', className: 'bg-muted text-muted-foreground' },
  operational: { label: 'Operational', className: 'bg-secondary text-secondary-foreground' },
  configuration: { label: 'Configuration', className: 'bg-primary/10 text-primary' },
  testing: { label: 'Testing', className: 'bg-warning/10 text-warning-foreground' },
  certification: { label: 'Certification', className: 'bg-primary/10 text-primary' },
  automated: { label: 'Automated', className: 'bg-secondary text-secondary-foreground' },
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

export function EvidenceLinksTable({ evidenceLinks }: EvidenceLinksTableProps) {
  const { execute: deleteLink } = useAction(deleteEvidenceLinkAction, {
    onSuccess: () => toast.success('Evidence unlinked'),
    onError: ({ error }) => toast.error(error?.serverError || 'Failed to unlink'),
  });

  if (evidenceLinks.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-muted-foreground/25 bg-muted/10 py-8">
        <FileText className="mb-2 h-8 w-8 text-muted-foreground/50" />
        <p className="text-sm text-muted-foreground">No evidence linked to this control yet</p>
        <p className="mt-1 text-xs text-muted-foreground/70">
          Link evidence submissions to this control to prove implementation
        </p>
      </div>
    );
  }

  return (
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
                  {link.evidenceSubmission.category && categoryLabels[link.evidenceSubmission.category] && (
                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${categoryLabels[link.evidenceSubmission.category].className}`}>
                      {categoryLabels[link.evidenceSubmission.category].label}
                    </span>
                  )}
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
                  {link.requirementMap && (
                    <>
                      <span className="text-muted-foreground/50">|</span>
                      <Badge variant="outline" className="text-xs">
                        {link.requirementMap.requirement.identifier || link.requirementMap.requirement.name}
                      </Badge>
                    </>
                  )}
                  {link.note && (
                    <>
                      <span className="text-muted-foreground/50">|</span>
                      <span className="italic">{link.note}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 w-8 shrink-0 p-0 text-muted-foreground hover:text-destructive"
              onClick={() => deleteLink({ id: link.id, controlId: link.controlId })}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        );
      })}
    </div>
  );
}
