'use client';

import { Button } from '@matproof/ui/button';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@matproof/ui/sheet';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@matproof/ui/select';
import { Input } from '@matproof/ui/input';
import { Label } from '@matproof/ui/label';
import type {
  EvidenceSubmission,
  FrameworkEditorRequirement,
  RequirementMap,
} from '@db';
import { Link2, Plus } from 'lucide-react';
import { useAction } from 'next-safe-action/hooks';
import { useState } from 'react';
import { toast } from 'sonner';
import { createEvidenceLinkAction } from '../actions/evidence-link-actions';

/**
 * Sentinel for "not tied to one requirement".
 *
 * Radix reserves the empty string: a SelectItem with `value=""` throws
 * "A <Select.Item /> must have a value prop that is not an empty string",
 * because "" is what clears the selection and shows the placeholder. That
 * throw happened during render, so opening this sheet took the whole page to
 * the error boundary rather than showing a broken control.
 */
const GENERAL_REQUIREMENT = 'general';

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

interface LinkEvidenceSheetProps {
  controlId: string;
  evidenceSubmissions: Pick<EvidenceSubmission, 'id' | 'formType' | 'status' | 'submittedAt'>[];
  requirementMaps: (Pick<RequirementMap, 'id'> & {
    requirement: Pick<FrameworkEditorRequirement, 'id' | 'name' | 'identifier'>;
  })[];
}

export function LinkEvidenceSheet({
  controlId,
  evidenceSubmissions,
  requirementMaps,
}: LinkEvidenceSheetProps) {
  const [open, setOpen] = useState(false);
  const [selectedSubmission, setSelectedSubmission] = useState('');
  const [selectedRequirement, setSelectedRequirement] = useState('');
  const [note, setNote] = useState('');

  const { execute, isExecuting } = useAction(createEvidenceLinkAction, {
    onSuccess: () => {
      toast.success('Evidence linked successfully');
      setOpen(false);
      setSelectedSubmission('');
      setSelectedRequirement('');
      setNote('');
    },
    onError: ({ error }) => {
      toast.error(error?.serverError || 'Failed to link evidence');
    },
  });

  const handleSubmit = () => {
    if (!selectedSubmission) {
      toast.error('Please select an evidence submission');
      return;
    }

    execute({
      evidenceSubmissionId: selectedSubmission,
      controlId,
      // The sentinel means "no specific requirement", same as unset.
      requirementMapId:
        selectedRequirement && selectedRequirement !== GENERAL_REQUIREMENT
          ? selectedRequirement
          : undefined,
      note: note || undefined,
    });
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Plus className="mr-1.5 h-3.5 w-3.5" />
        Link Evidence
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle className="flex items-center gap-2">
              <Link2 className="h-4 w-4" />
              Link Evidence to Control
            </SheetTitle>
          </SheetHeader>

          <div className="mt-6 space-y-5">
            {/* Evidence Submission Picker */}
            <div className="space-y-2">
              <Label>Evidence Submission *</Label>
              <Select value={selectedSubmission} onValueChange={setSelectedSubmission}>
                <SelectTrigger>
                  <SelectValue placeholder="Select evidence..." />
                </SelectTrigger>
                <SelectContent>
                  {evidenceSubmissions.length === 0 ? (
                    <div className="px-3 py-2 text-sm text-muted-foreground">
                      No evidence submissions yet
                    </div>
                  ) : (
                    evidenceSubmissions.map((sub) => (
                      <SelectItem key={sub.id} value={sub.id}>
                        <div className="flex items-center gap-2">
                          <span>{formTypeLabels[sub.formType] || sub.formType}</span>
                          <span className="text-xs text-muted-foreground">
                            {new Date(sub.submittedAt).toLocaleDateString('en-GB', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                          <span
                            className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                              sub.status === 'approved'
                                ? 'bg-primary/10 text-primary'
                                : sub.status === 'rejected'
                                  ? 'bg-destructive/10 text-destructive'
                                  : 'bg-warning/10 text-warning-foreground'
                            }`}
                          >
                            {sub.status}
                          </span>
                        </div>
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            {/* Requirement Picker (optional) */}
            {requirementMaps.length > 0 && (
              <div className="space-y-2">
                <Label>Specific Requirement (optional)</Label>
                <Select value={selectedRequirement} onValueChange={setSelectedRequirement}>
                  <SelectTrigger>
                    <SelectValue placeholder="Applies to control generally" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={GENERAL_REQUIREMENT}>General (all requirements)</SelectItem>
                    {requirementMaps.map((rm) => (
                      <SelectItem key={rm.id} value={rm.id}>
                        {rm.requirement.identifier
                          ? `${rm.requirement.identifier} — ${rm.requirement.name}`
                          : rm.requirement.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Optionally link to a specific requirement this evidence proves
                </p>
              </div>
            )}

            {/* Note */}
            <div className="space-y-2">
              <Label>Note (optional)</Label>
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Proves annual pen test per Art. 25(1)"
                maxLength={500}
              />
            </div>

            {/* Submit */}
            <Button
              onClick={handleSubmit}
              disabled={!selectedSubmission || isExecuting}
              className="w-full"
            >
              {isExecuting ? 'Linking...' : 'Link Evidence'}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
