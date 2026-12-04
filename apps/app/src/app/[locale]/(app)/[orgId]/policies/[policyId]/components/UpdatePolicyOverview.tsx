'use client';

import { formatDepartment } from '@/lib/format-department';
import { submitPolicyForApprovalAction } from '@/actions/policies/submit-policy-for-approval-action';
import { updatePolicyFormAction } from '@/actions/policies/update-policy-form-action';
import { SelectAssignee } from '@/components/SelectAssignee';
import { StatusIndicator } from '@/components/status-indicator';
import { Departments, Frequency, Member, type Policy, PolicyStatus, User } from '@db';
import { Grid, HStack, Stack, Text } from '@matproof/ui';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  Button,
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui';
import { CalendarIcon } from '@matproof/ui/icons';
import { format } from 'date-fns';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { SubmitApprovalDialog } from './SubmitApprovalDialog';

interface UpdatePolicyOverviewProps {
  policy: Policy & {
    approver: (Member & { user: User }) | null;
  };
  assignees: (Member & { user: User })[];
  isPendingApproval: boolean;
  onMutate?: () => void;
}

export function UpdatePolicyOverview({
  policy,
  assignees,
  isPendingApproval,
  onMutate,
}: UpdatePolicyOverviewProps) {
  const t = useTranslations('policies');
  const [isApprovalDialogOpen, setIsApprovalDialogOpen] = useState(false);
  const [isStatusChangeDialogOpen, setIsStatusChangeDialogOpen] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<{
    status: { from: PolicyStatus; to: PolicyStatus } | null;
    assigneeId: { from: string | null; to: string | null } | null;
    department: { from: Departments | null; to: Departments } | null;
    reviewFrequency: { from: Frequency | null; to: Frequency } | null;
    formData: {
      status: PolicyStatus;
      assigneeId: string | null;
      department: Departments;
      reviewFrequency: Frequency;
      reviewDate: Date;
    };
  } | null>(null);
  const [selectedApproverId, setSelectedApproverId] = useState<string | null>(null);

  const [selectedStatus, setSelectedStatus] = useState<PolicyStatus>(policy.status);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string | null>(policy.assigneeId);
  const [selectedDepartment, setSelectedDepartment] = useState<Departments>(
    policy.department || Departments.admin,
  );
  const [selectedFrequency, setSelectedFrequency] = useState<Frequency>(
    policy.frequency || Frequency.monthly,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formInteracted, setFormInteracted] = useState(false);

  const fieldsDisabled = isPendingApproval;

  const updatePolicyForm = useAction(updatePolicyFormAction, {
    onSuccess: () => {
      toast.success(t('policyUpdatedSuccess'));
      setIsSubmitting(false);
      setFormInteracted(false);
      onMutate?.();
    },
    onError: () => {
      toast.error(t('failedToUpdatePolicy'));
      setIsSubmitting(false);
    },
  });

  const submitForApproval = useAction(submitPolicyForApprovalAction, {
    onSuccess: () => {
      toast.success(t('policySubmittedForApproval'));
      setIsSubmitting(false);
      setIsApprovalDialogOpen(false);
      setFormInteracted(false);
      setSelectedStatus('needs_review');
      onMutate?.();
    },
    onError: () => {
      toast.error(t('failedToSubmitForApproval'));
      setIsSubmitting(false);
    },
  });

  const handleFormChange = () => {
    setFormInteracted(true);
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSubmitting(true);

    const status = selectedStatus;
    const assigneeId = selectedAssigneeId;
    const department = selectedDepartment;
    const reviewFrequency = selectedFrequency;
    const reviewDate = policy.reviewDate ? new Date(policy.reviewDate) : new Date();

    // Case 1: Moving to published (from draft/needs_review) - requires approval
    if (['draft', 'needs_review'].includes(policy.status) && status === 'published') {
      setIsApprovalDialogOpen(true);
      setIsSubmitting(false);
      return;
    }

    // Case 2: Any other changes - show confirmation dialog with list of changes
    const statusChanged = status !== policy.status;
    const assigneeChanged = assigneeId !== policy.assigneeId;
    const departmentChanged = department !== policy.department;
    const frequencyChanged = reviewFrequency !== policy.frequency;

    setPendingChanges({
      status: statusChanged ? { from: policy.status, to: status } : null,
      assigneeId: assigneeChanged ? { from: policy.assigneeId, to: assigneeId } : null,
      department: departmentChanged ? { from: policy.department, to: department } : null,
      reviewFrequency: frequencyChanged ? { from: policy.frequency, to: reviewFrequency } : null,
      formData: { assigneeId, department, reviewFrequency, reviewDate, status },
    });
    setIsStatusChangeDialogOpen(true);
    setIsSubmitting(false);
  };

  const handleConfirmChanges = () => {
    if (!pendingChanges) return;

    setIsSubmitting(true);
    updatePolicyForm.execute({
      id: policy.id,
      status: pendingChanges.formData.status,
      assigneeId: pendingChanges.formData.assigneeId,
      department: pendingChanges.formData.department,
      review_frequency: pendingChanges.formData.reviewFrequency,
      review_date: pendingChanges.formData.reviewDate,
      approverId: null,
      entityId: policy.id,
    });
    setIsStatusChangeDialogOpen(false);
    setPendingChanges(null);
  };

  const handleConfirmApproval = () => {
    if (!selectedApproverId) {
      toast.error(t('approverRequired'));
      return;
    }

    const assigneeId = selectedAssigneeId;
    const department = selectedDepartment;
    const reviewFrequency = selectedFrequency;
    const reviewDate = policy.reviewDate ? new Date(policy.reviewDate) : new Date();

    setIsSubmitting(true);
    submitForApproval.execute({
      id: policy.id,
      status: PolicyStatus.needs_review,
      assigneeId,
      department,
      review_frequency: reviewFrequency,
      review_date: reviewDate,
      approverId: selectedApproverId,
      entityId: policy.id,
    });
    setSelectedApproverId(null);
  };

  const hasFormChanges = formInteracted;

  let buttonText = t('settings.save');
  // Only show "Submit for Approval" when moving TO published from draft/needs_review
  if (['draft', 'needs_review'].includes(policy.status) && selectedStatus === 'published') {
    buttonText = t('settings.submitForApproval');
  }

  const isLoading = isSubmitting || updatePolicyForm.isExecuting || submitForApproval.isExecuting;

  return (
    <>
      <form id="policy-form" onSubmit={handleSubmit}>
        <Stack gap="md">
          <Grid cols={{ base: '1', md: '2' }} gap="4">
            {/* Status Field */}
            <Stack gap="sm">
              <Label htmlFor="status">{t('status')}</Label>
              <input type="hidden" name="status" id="status" value={selectedStatus} />
              <Select
                value={selectedStatus}
                disabled={fieldsDisabled}
                onValueChange={(value) => {
                  setSelectedStatus(value as PolicyStatus);
                  handleFormChange();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('selectStatus')}>
                    <StatusIndicator status={selectedStatus} />
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(PolicyStatus).map((statusOption) => (
                    <SelectItem key={statusOption} value={statusOption}>
                      <StatusIndicator status={statusOption} />
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Stack>

            {/* Review Frequency Field */}
            <Stack gap="sm">
              <Label htmlFor="review_frequency">{t('settings.reviewFrequency')}</Label>
              <input type="hidden" name="review_frequency" value={selectedFrequency} />
              <Select
                value={selectedFrequency}
                disabled={fieldsDisabled}
                onValueChange={(value) => {
                  setSelectedFrequency(value as Frequency);
                  handleFormChange();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('selectReviewFrequency')}>
                    {selectedFrequency.charAt(0).toUpperCase() + selectedFrequency.slice(1)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(Frequency).map((frequency) => (
                    <SelectItem key={frequency} value={frequency}>
                      {frequency.charAt(0).toUpperCase() + frequency.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Stack>

            {/* Department Field */}
            <Stack gap="sm">
              <Label htmlFor="department">{t('settings.department')}</Label>
              <input type="hidden" name="department" value={selectedDepartment} />
              <Select
                value={selectedDepartment}
                disabled={fieldsDisabled}
                onValueChange={(value) => {
                  setSelectedDepartment(value as Departments);
                  handleFormChange();
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder={t('selectDepartment')}>
                    {formatDepartment(selectedDepartment)}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.values(Departments).map((dept) => (
                    <SelectItem key={dept} value={dept}>
                      {formatDepartment(dept)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Stack>

            {/* Assignee Field */}
            <Stack gap="sm">
              <Label htmlFor="assigneeId">{t('settings.assignee')}</Label>
              <SelectAssignee
                assignees={assignees}
                onAssigneeChange={(id) => {
                  setSelectedAssigneeId(id);
                  handleFormChange();
                }}
                assigneeId={selectedAssigneeId || ''}
                disabled={fieldsDisabled}
                withTitle={false}
              />
            </Stack>

            {/* Review Date Field */}
            <Stack gap="sm">
              <Label htmlFor="review_date">{t('settings.reviewDate')}</Label>
              <InputGroup>
                <InputGroupInput
                  id="review_date_display"
                  value={policy.reviewDate ? format(new Date(policy.reviewDate), 'PPP') : t('none')}
                  disabled
                  readOnly
                />
                <InputGroupAddon align="inline-end">
                  <CalendarIcon size={16} />
                </InputGroupAddon>
              </InputGroup>
              <input
                type="hidden"
                id="review_date"
                name="review_date"
                value={
                  policy.reviewDate
                    ? new Date(policy.reviewDate).toISOString()
                    : new Date().toISOString()
                }
              />
            </Stack>
          </Grid>

          {!isPendingApproval && (
            <HStack justify="end">
              <Button
                disabled={!hasFormChanges || isLoading}
                loading={isLoading}
                onClick={(e) => {
                  e.preventDefault();
                  const form = document.getElementById('policy-form') as HTMLFormElement;
                  form.requestSubmit();
                }}
              >
                {buttonText}
              </Button>
            </HStack>
          )}
        </Stack>
      </form>

      <SubmitApprovalDialog
        isOpen={isApprovalDialogOpen}
        onOpenChange={setIsApprovalDialogOpen}
        assignees={assignees}
        selectedApproverId={selectedApproverId}
        onSelectedApproverIdChange={setSelectedApproverId}
        onConfirm={handleConfirmApproval}
        isSubmitting={isSubmitting}
      />

      <AlertDialog
        open={isStatusChangeDialogOpen}
        onOpenChange={(open) => {
          setIsStatusChangeDialogOpen(open);
          if (!open) setPendingChanges(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('confirmChanges.title')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('confirmChanges.description')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Stack gap="0">
            {pendingChanges?.status && (
              <HStack justify="between" align="center">
                <Text size="sm" variant="muted">
                  {t('status')}
                </Text>
                <Text size="sm">
                  <Text as="span" size="sm" variant="muted">
                    {pendingChanges.status.from
                      .replace('_', ' ')
                      .replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                  <Text as="span" size="sm" variant="muted">
                    {' → '}
                  </Text>
                  <Text as="span" size="sm" weight="medium">
                    {pendingChanges.status.to
                      .replace('_', ' ')
                      .replace(/\b\w/g, (c) => c.toUpperCase())}
                  </Text>
                </Text>
              </HStack>
            )}
            {pendingChanges?.assigneeId && (
              <HStack justify="between" align="center">
                <Text size="sm" variant="muted">
                  {t('settings.assignee')}
                </Text>
                <Text size="sm">
                  <Text as="span" size="sm" variant="muted">
                    {assignees.find((a) => a.id === pendingChanges.assigneeId?.from)?.user.name ??
                      t('unassigned')}
                  </Text>
                  <Text as="span" size="sm" variant="muted">
                    {' → '}
                  </Text>
                  <Text as="span" size="sm" weight="medium">
                    {assignees.find((a) => a.id === pendingChanges.assigneeId?.to)?.user.name ??
                      t('unassigned')}
                  </Text>
                </Text>
              </HStack>
            )}
            {pendingChanges?.department && (
              <HStack justify="between" align="center">
                <Text size="sm" variant="muted">
                  {t('settings.department')}
                </Text>
                <Text size="sm">
                  <Text as="span" size="sm" variant="muted">
                    {pendingChanges.department.from
                      ? formatDepartment(pendingChanges.department.from)
                      : ''}
                  </Text>
                  <Text as="span" size="sm" variant="muted">
                    {' → '}
                  </Text>
                  <Text as="span" size="sm" weight="medium">
                    {formatDepartment(pendingChanges.department.to)}
                  </Text>
                </Text>
              </HStack>
            )}
            {pendingChanges?.reviewFrequency && (
              <HStack justify="between" align="center">
                <Text size="sm" variant="muted">
                  {t('settings.reviewFrequency')}
                </Text>
                <Text size="sm">
                  <Text as="span" size="sm" variant="muted">
                    {pendingChanges.reviewFrequency.from
                      ? pendingChanges.reviewFrequency.from.charAt(0).toUpperCase() + pendingChanges.reviewFrequency.from.slice(1)
                      : ''}
                  </Text>
                  <Text as="span" size="sm" variant="muted">
                    {' → '}
                  </Text>
                  <Text as="span" size="sm" weight="medium">
                    {pendingChanges.reviewFrequency.to.charAt(0).toUpperCase() + pendingChanges.reviewFrequency.to.slice(1)}
                  </Text>
                </Text>
              </HStack>
            )}
          </Stack>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('confirmChanges.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmChanges} disabled={isSubmitting}>
              {isSubmitting ? t('confirmChanges.saving') : t('confirmChanges.confirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
