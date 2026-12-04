import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { DisclosuresList } from './components/DisclosuresList';
import { CreateDisclosureSheet } from './components/CreateDisclosureSheet';

export default async function DisclosuresPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const [disclosuresRes, progressRes] = await Promise.all([
    serverApi.get('/v1/csrd/own/disclosures?year=2025', orgId),
    serverApi.get('/v1/csrd/own/disclosures/progress?year=2025', orgId),
  ]);

  const disclosures = (disclosuresRes.data as any)?.data || [];
  const progress = progressRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('disclosures.title')}
        description={t('disclosures.description')}
        actions={<CreateDisclosureSheet orgId={orgId} />}
      />

      {/* Progress by ESRS Standard */}
      {progress?.byStandard && Object.keys(progress.byStandard).length > 0 && (
        <div className="mb-6 space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">
            {t('disclosures.progressByStandard')}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(
              progress.byStandard as Record<string, { total: number; completed: number }>,
            ).map(([standard, data]) => {
              const pct = data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;
              return (
                <div key={standard} className="rounded-lg border p-3">
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-medium">{standard}</span>
                    <span className="text-muted-foreground">
                      {data.completed}/{data.total} ({pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted">
                    <div
                      className="h-1.5 rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <DisclosuresList disclosures={disclosures} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('disclosures.title'),
  };
}
