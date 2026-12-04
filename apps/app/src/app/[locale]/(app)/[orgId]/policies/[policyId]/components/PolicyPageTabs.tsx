'use client';

import type { Control, Member, Policy, User } from '@db';
import type { JSONContent } from '@tiptap/react';
import { Stack } from '@matproof/ui';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@matproof/ui';
import { useSearchParams } from 'next/navigation';
import { usePathname, useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Comments } from '@/components/comments/Comments';
import type { AuditLogWithRelations } from '../data';
import { PolicyContentManager } from '../editor/components/PolicyDetails';
import { usePolicy } from '../hooks/usePolicy';
import { PolicyAlerts } from './PolicyAlerts';
import { PolicyArchiveSheet } from './PolicyArchiveSheet';
import { PolicyControlMappings } from './PolicyControlMappings';
import { PolicyDeleteDialog } from './PolicyDeleteDialog';
import { PolicyOverviewSheet } from './PolicyOverviewSheet';
import { PolicySettingsCard } from './PolicySettingsCard';
import { PolicyVersionHistory } from './PolicyVersionHistory';
import { RecentAuditLogs } from './RecentAuditLogs';

interface PolicyPageTabsProps {
  policy: (Policy & { approver: (Member & { user: User }) | null }) | null;
  assignees: (Member & { user: User })[];
  mappedControls: Control[];
  allControls: Control[];
  isPendingApproval: boolean;
  policyId: string;
  organizationId: string;
  logs: AuditLogWithRelations[];
  showAiAssistant: boolean;
  frameworks: { id: string; name: string; instanceId: string | null }[];
}

export function PolicyPageTabs({
  policy: initialPolicy,
  assignees,
  mappedControls,
  allControls,
  isPendingApproval: initialIsPendingApproval,
  policyId,
  organizationId,
  logs,
  showAiAssistant,
  frameworks,
}: PolicyPageTabsProps) {
  const t = useTranslations('policies');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Use SWR for policy data with initial data from server
  const { policy, mutate } = usePolicy({
    policyId,
    organizationId,
    initialData: initialPolicy,
  });

  // Derive isPendingApproval from current policy data
  const isPendingApproval = policy ? !!policy.approverId : initialIsPendingApproval;

  const isDeleteDialogOpen = searchParams.get('delete-policy') === 'true';

  const handleCloseDeleteDialog = () => {
    const params = new URLSearchParams(searchParams.toString());
    params.delete('delete-policy');
    const query = params.toString();
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  return (
    <Stack gap="md">
      {/* Alerts always visible above tabs */}
      <PolicyAlerts policy={policy} isPendingApproval={isPendingApproval} onMutate={mutate} />

      <Tabs defaultValue="overview">
        <Stack gap="lg">
          <TabsList>
            <TabsTrigger value="overview">{t('tabs.overview')}</TabsTrigger>
            <TabsTrigger value="content">{t('tabs.content')}</TabsTrigger>
            <TabsTrigger value="versions">{t('tabs.versions')}</TabsTrigger>
            <TabsTrigger value="activity">{t('tabs.activity')}</TabsTrigger>
            <TabsTrigger value="comments">{t('tabs.comments')}</TabsTrigger>
          </TabsList>

          <TabsContent value="overview">
            <Stack gap="md">
              <PolicySettingsCard
                policy={policy}
                assignees={assignees}
                isPendingApproval={isPendingApproval}
                onMutate={mutate}
                frameworks={frameworks}
              />
              <PolicyControlMappings
                mappedControls={mappedControls}
                allControls={allControls}
                isPendingApproval={isPendingApproval}
              />
            </Stack>
          </TabsContent>

          <TabsContent value="content">
            <PolicyContentManager
              isPendingApproval={isPendingApproval}
              policyId={policyId}
              policyContent={policy?.content ? (policy.content as JSONContent[]) : []}
              displayFormat={policy?.displayFormat}
              pdfUrl={policy?.pdfUrl}
              aiAssistantEnabled={showAiAssistant}
              onMutate={mutate}
            />
          </TabsContent>

          <TabsContent value="versions">
            <PolicyVersionHistory
              policyId={policyId}
              organizationId={organizationId}
              onRestore={() => mutate()}
            />
          </TabsContent>

          <TabsContent value="activity">
            <RecentAuditLogs logs={logs} />
          </TabsContent>

          <TabsContent value="comments">
            <Comments entityId={policyId} entityType="policy" organizationId={organizationId} />
          </TabsContent>
        </Stack>
      </Tabs>

      {/* Sheets and dialogs that can be triggered from anywhere */}
      {policy && (
        <>
          <PolicyOverviewSheet policy={policy} />
          <PolicyArchiveSheet policy={policy} onMutate={() => mutate()} />
          <PolicyDeleteDialog
            isOpen={isDeleteDialogOpen}
            onClose={handleCloseDeleteDialog}
            policy={policy}
          />
        </>
      )}
    </Stack>
  );
}
