import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ConformityStepRow } from './components/ConformityStepRow';

export default async function ConformityPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems');

  const systemRes = await serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId);

  if (!systemRes.data) {
    notFound();
  }

  const system = systemRes.data as any;
  const assessment =
    system.conformityAssessments && system.conformityAssessments.length > 0
      ? system.conformityAssessments[0]
      : null;

  if (!assessment) {
    return (
      <PageLayout>
        <PageHeader
          title={t('conformityWorkflow.title')}
          description={t('conformityWorkflow.description')}
        />
        <div className="rounded-lg border p-8 text-center">
          <p className="text-muted-foreground">
            {t('conformityWorkflow.noAssessment')}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {t('conformityWorkflow.classifyFirst')}
          </p>
        </div>
      </PageLayout>
    );
  }

  const steps =
    typeof assessment.steps === 'string'
      ? JSON.parse(assessment.steps)
      : assessment.steps || [];

  const completedCount = steps.filter((s: any) => s.completed).length;
  const totalCount = steps.length;
  const progressPercentage =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  return (
    <PageLayout>
      <PageHeader
        title={t('conformityWorkflow.title')}
        description={`${system.name} - ${t('conformityWorkflow.description')}`}
      />

      {/* Progress bar */}
      <div className="mb-6 rounded-lg border p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium">
            {t('conformityWorkflow.progress')}
          </span>
          <span className="text-muted-foreground">
            {completedCount} / {totalCount} {t('conformityWorkflow.stepsCompleted')} ({progressPercentage}%)
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
        <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
          <span className="capitalize">
            {t('conformityWorkflow.assessmentStatus')}: {assessment.status.replace(/_/g, ' ')}
          </span>
          {assessment.status === 'passed' && (
            <span className="inline-flex items-center rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              {t('conformityWorkflow.passed')}
            </span>
          )}
        </div>
      </div>

      {/* Steps list */}
      <div className="space-y-3">
        {steps.map((step: any) => (
          <ConformityStepRow
            key={step.id}
            step={step}
            aiSystemId={aiSystemId}
            assessmentId={assessment.id}
            orgId={orgId}
          />
        ))}
      </div>
    </PageLayout>
  );
}
