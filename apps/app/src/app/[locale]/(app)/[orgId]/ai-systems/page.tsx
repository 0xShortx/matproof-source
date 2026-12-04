import Link from 'next/link';
import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { AiSystemsTable } from './components/AiSystemsTable';
import { CreateAiSystemSheet } from './components/CreateAiSystemSheet';
import { EuAiActTimeline } from './components/EuAiActTimeline';

export default async function AiSystemsPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('aiSystems');

  const [systemsRes, statsRes] = await Promise.all([
    serverApi.get('/v1/ai-systems', orgId),
    serverApi.get('/v1/ai-systems/stats', orgId),
  ]);

  const systems = (systemsRes.data as any)?.data || [];
  const stats = statsRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/${orgId}/ai-systems/shadow-ai`}
              className="inline-flex items-center rounded-md border px-3 py-1.5 text-sm hover:bg-muted"
            >
              Shadow AI Discovery
            </Link>
            <CreateAiSystemSheet orgId={orgId} />
          </div>
        }
      />

      {/* Stats Bar */}
      {stats && stats.total > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-muted-foreground">{t('total')}:</span>{' '}
            <span className="font-medium">{stats.total || 0}</span>
          </div>
          {stats.byRiskCategory &&
            Object.entries(stats.byRiskCategory).map(([category, count]) => (
              <div key={category}>
                <span
                  className={`inline-flex items-center gap-1.5 ${getRiskCategoryClass(category)}`}
                >
                  <span className="h-2 w-2 rounded-full bg-current" />
                  <span className="capitalize">
                    {category.replace(/_/g, ' ')}:
                  </span>
                </span>{' '}
                <span className="font-medium">{count as number}</span>
              </div>
            ))}
        </div>
      )}

      <AiSystemsTable systems={systems} orgId={orgId} />

      <div className="mt-8">
        <EuAiActTimeline />
      </div>
    </PageLayout>
  );
}

function getRiskCategoryClass(category: string): string {
  switch (category) {
    case 'prohibited':
      return 'text-destructive font-semibold';
    case 'high_risk':
      return 'text-destructive';
    case 'limited_risk':
      return 'text-warning-foreground';
    case 'minimal_risk':
      return 'text-primary';
    default:
      return 'text-muted-foreground';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('aiSystems');
  return {
    title: t('title'),
  };
}
