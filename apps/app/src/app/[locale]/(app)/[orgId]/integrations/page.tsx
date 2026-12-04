import { PlanLimitBanner } from '@/components/plan-limit-banner';
import { db } from '@db/server';
import { PageHeader, PageLayout, Stack } from '@matproof/ui';
import { getTranslations } from 'next-intl/server';
import { PLAN_LIMITS } from '@/lib/pricing';
import { PlatformIntegrations } from './components/PlatformIntegrations';

interface PageProps {
  params: Promise<{ orgId: string }>;
}

export default async function IntegrationsPage({ params }: PageProps) {
  const { orgId } = await params;
  const t = await getTranslations('integrations');

  // Fetch organization's tasks that have a template (can be automated)
  const orgTasks = await db.task.findMany({
    where: {
      organizationId: orgId,
      taskTemplateId: { not: null },
    },
    select: {
      id: true,
      title: true,
      description: true,
      taskTemplateId: true,
    },
    orderBy: {
      title: 'asc',
    },
  });

  // Map to the format expected by the component
  const taskTemplates = orgTasks.map((task) => ({
    id: task.taskTemplateId as string, // Used as taskTemplateId for matching
    taskId: task.id, // Actual task ID for navigation
    name: task.title,
    description: task.description,
  }));

  // Fetch plan limits for banner
  const orgData = await db.organization.findUnique({
    where: { id: orgId },
    select: {
      plan: true,
      _count: {
        select: { integrationConnections: true },
      },
    },
  });
  const plan = (orgData?.plan ?? 'free') as keyof typeof PLAN_LIMITS;
  const limits = PLAN_LIMITS[plan];
  const integrationCount = orgData?._count.integrationConnections ?? 0;
  const integrationsBlocked = limits.maxIntegrations === 0;

  return (
    <PageLayout>
      <Stack gap="md">
        <PlanLimitBanner
          current={integrationCount}
          max={limits.maxIntegrations}
          resource="integration"
          orgId={orgId}
        />
        <PageHeader title={t('integrations')} />
        {!integrationsBlocked && (
          <PlatformIntegrations taskTemplates={taskTemplates} />
        )}
      </Stack>
    </PageLayout>
  );
}
