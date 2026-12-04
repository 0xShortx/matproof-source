'use client';

import { acceptRequestedPolicyChangesAction } from '@/actions/policies/accept-requested-policy-changes';
import { denyRequestedPolicyChangesAction } from '@/actions/policies/deny-requested-policy-changes';
import { authClient } from '@/utils/auth-client';
import type { Member, Policy, User } from '@db';
import { ApprovalBanner, HStack, Stack, Text } from '@matproof/ui';
import { Button, Label, Textarea } from '@matproof/ui';
import { Archive, Renew, Time } from '@matproof/ui/icons';
import { format } from 'date-fns';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { useRef } from 'react';
import { toast } from 'sonner';

interface PolicyAlertsProps {
  policy: (Policy & { approver: (Member & { user: User }) | null }) | null;
  isPendingApproval: boolean;
  onMutate?: () => void;
}

export function PolicyAlerts({ policy, isPendingApproval, onMutate }: PolicyAlertsProps) {
  const t = useTranslations('policies');
  const { data: activeMember } = authClient.useActiveMember();
  const router = useRouter();
  const searchParams = useSearchParams();
  const canCurrentUserApprove = policy?.approverId === activeMember?.id;

  const approveCommentRef = useRef<HTMLTextAreaElement>(null);
  const rejectCommentRef = useRef<HTMLTextAreaElement>(null);

  const denyPolicyChanges = useAction(denyRequestedPolicyChangesAction, {
    onSuccess: () => {
      toast.info(t('policyChangesDenied'));
      onMutate?.();
    },
    onError: () => {
      toast.error(t('failedToDenyPolicyChanges'));
    },
  });

  const acceptPolicyChanges = useAction(acceptRequestedPolicyChangesAction, {
    onSuccess: () => {
      toast.success(t('policyChangesAccepted'));
      onMutate?.();
    },
    onError: () => {
      toast.error(t('failedToAcceptPolicyChanges'));
    },
  });

  const handleApprove = () => {
    if (policy?.id && policy.approverId) {
      const comment = approveCommentRef.current?.value?.trim() || undefined;
      acceptPolicyChanges.execute({
        id: policy.id,
        approverId: policy.approverId,
        comment,
        entityId: policy.id,
      });
    }
  };

  const handleDeny = () => {
    if (policy?.id && policy.approverId) {
      const comment = rejectCommentRef.current?.value?.trim() || undefined;
      denyPolicyChanges.execute({
        id: policy.id,
        approverId: policy.approverId,
        comment,
        entityId: policy.id,
      });
    }
  };

  const handleOpenArchiveSheet = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('archive-policy-sheet', 'true');
    router.push(`?${params.toString()}`);
  };

  if (!policy) {
    return null;
  }

  const showPendingAlert = isPendingApproval;
  const showArchivedAlert = policy.isArchived;

  if (!showPendingAlert && !showArchivedAlert) {
    return null;
  }

  const approverName = `${policy?.approver?.user?.name} (${policy?.approver?.user?.email})`;

  return (
    <Stack gap="md">
      {showPendingAlert && canCurrentUserApprove && (
        <ApprovalBanner
          variant="warning"
          title={t('alerts.approvalRequired')}
          description={t('alerts.approvalRequiredDesc')}
          onApprove={handleApprove}
          onReject={handleDeny}
          approveLoading={acceptPolicyChanges.isPending}
          rejectLoading={denyPolicyChanges.isPending}
          approveConfirmation={{
            title: t('alerts.approveTitle'),
            description: t('alerts.approveDesc'),
            content: (
              <Stack gap="2">
                <Label htmlFor="approve-comment">{t('alerts.reasonOptional')}</Label>
                <Textarea
                  ref={approveCommentRef}
                  id="approve-comment"
                  className="w-full"
                  placeholder={t('alerts.approveCommentPlaceholder')}
                />
              </Stack>
            ),
            confirmText: t('alerts.approve'),
            cancelText: t('confirmChanges.cancel'),
          }}
          rejectConfirmation={{
            title: t('alerts.denyTitle'),
            description: t('alerts.denyDesc'),
            content: (
              <Stack gap="2">
                <Label htmlFor="reject-comment">{t('alerts.reasonOptional')}</Label>
                <Textarea
                  ref={rejectCommentRef}
                  id="reject-comment"
                  className="w-full"
                  placeholder={t('alerts.approveCommentPlaceholder')}
                />
              </Stack>
            ),
            confirmText: t('alerts.deny'),
            cancelText: t('confirmChanges.cancel'),
          }}
        />
      )}

      {showPendingAlert && !canCurrentUserApprove && (
        <div className="rounded-lg border border-l-4 border-border border-l-muted-foreground/50 bg-background p-4">
          <HStack gap="3" align="start">
            <Text as="span" variant="muted">
              <Time size={20} />
            </Text>
            <Stack gap="1">
              <Text size="sm" weight="medium" leading="tight">
                {t('alerts.pendingApproval')}
              </Text>
              <Text size="sm" variant="muted">
                {t('alerts.waitingForApprover', { approverName })}
              </Text>
            </Stack>
          </HStack>
        </div>
      )}

      {showArchivedAlert && (
        <div className="rounded-lg border border-l-4 border-border border-l-muted-foreground/50 bg-background p-4">
          <HStack gap="3" align="center" justify="between">
            <HStack gap="3" align="start">
              <Text as="span" variant="muted">
                <Archive size={20} />
              </Text>
              <Stack gap="1">
                <Text size="sm" weight="medium" leading="tight">
                  {t('alerts.policyArchived')}
                </Text>
                <Text size="sm" variant="muted">
                  {t('alerts.archivedOn', { date: format(new Date(policy?.updatedAt ?? new Date()), 'PPP') })}
                </Text>
              </Stack>
            </HStack>
            <Button
              size="sm"
              variant="outline"
              onClick={handleOpenArchiveSheet}
            >
              <Renew size={12} className="mr-2" />
              {t('alerts.restore')}
            </Button>
          </HStack>
        </div>
      )}
    </Stack>
  );
}
