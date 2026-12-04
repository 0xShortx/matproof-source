import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { Scope3Grid } from './components/Scope3Grid';

interface Scope3Summary {
  totalEmissions: number;
  categoriesFilled: number;
  totalCategories: number;
  byCategory: Record<string, number>;
  byDataQuality: Record<string, number>;
  materialCategories: string[];
}

interface Scope3Record {
  id: string;
  reportingYear: number;
  category: string;
  activityAmount: number;
  activityUnit: string;
  emissionFactorKgCo2e: number;
  emissionFactorSource: string;
  totalEmissionsTco2e: number;
  calculationMethod: string;
  dataQuality: string;
  isMaterialCategory: boolean;
  notes: string | null;
}

export default async function Scope3OwnPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const [scope3Res, summaryRes] = await Promise.all([
    serverApi.get<{ data: Scope3Record[] }>('/v1/csrd/own/scope3/2025', orgId),
    serverApi.get<{ data: Scope3Summary }>(
      '/v1/csrd/own/scope3/2025/summary',
      orgId,
    ),
  ]);

  const scope3Data = (scope3Res.data as any)?.data ?? [];
  const summary = (summaryRes.data as any)?.data ?? null;

  return (
    <PageLayout>
      <PageHeader
        title={t('scope3Own.title')}
        description={t('scope3Own.description')}
      />

      {/* Summary Card */}
      {summary && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">
              {t('scope3Own.totalEmissions')}
            </div>
            <div className="mt-1 text-2xl font-bold">
              {summary.totalEmissions.toLocaleString()} tCO2e
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">
              {t('scope3Own.categoriesFilled')}
            </div>
            <div className="mt-1 text-2xl font-bold">
              {summary.categoriesFilled} / {summary.totalCategories}
            </div>
          </div>
          <div className="rounded-lg border p-4">
            <div className="text-sm text-muted-foreground">
              {t('scope3Own.materialCategories')}
            </div>
            <div className="mt-1 text-2xl font-bold">
              {summary.materialCategories.length}
            </div>
          </div>
        </div>
      )}

      <Scope3Grid existingData={scope3Data} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('scope3Own.title'),
  };
}
