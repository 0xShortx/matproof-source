import { Breadcrumb } from "@matproof/design-system";
import { getFeatureFlags } from '@/app/posthog';
import { auth } from '@/utils/auth';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { Link } from '@/i18n/navigation';
import { PolicyHeaderActions } from './components/PolicyHeaderActions';
import PolicyPage from './components/PolicyPage';
import { getAssignees, getLogsForPolicy, getPolicy, getPolicyControlMappingInfo, getPolicyFrameworks } from './data';

export default async function PolicyDetails({
  params,
}: {
  params: Promise<{ policyId: string; orgId: string }>;
}) {
  const { policyId, orgId } = await params;

  const [policy, assignees, { mappedControls, allControls }, logs, frameworks] = await Promise.all([
    getPolicy(policyId),
    getAssignees(),
    getPolicyControlMappingInfo(policyId),
    getLogsForPolicy(policyId),
    getPolicyFrameworks(policyId),
  ]);

  const isPendingApproval = !!policy?.approverId;

  // Check feature flag for AI policy editor
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  const flags = session?.user?.id ? await getFeatureFlags(session.user.id) : {};
  const isAiPolicyEditorEnabled =
    flags['is-ai-policy-assistant-enabled'] === true ||
    flags['is-ai-policy-assistant-enabled'] === 'true';

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Policies',
            href: `/${orgId}/policies`,
            props: { render: <Link href={`/${orgId}/policies`} /> },
          },
          { label: policy?.name ?? 'Policy', isCurrent: true },
        ]}
      />
      <PageHeader
        title={policy?.name ?? 'Policy'}
        actions={<PolicyHeaderActions policy={policy} logs={logs} />}
      />
      <PolicyPage
        policy={policy}
        policyId={policyId}
        organizationId={orgId}
        assignees={assignees}
        mappedControls={mappedControls}
        allControls={allControls}
        isPendingApproval={isPendingApproval}
        logs={logs}
        showAiAssistant={isAiPolicyEditorEnabled}
        frameworks={frameworks}
      />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: 'Policy Overview',
  };
}
