import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { ChecklistItem } from './components/ChecklistItem';

export default async function CompliancePage(props: {
  params: Promise<{ orgId: string; productId: string }>;
}) {
  const { orgId, productId } = await props.params;
  const t = await getTranslations('products');

  const [productRes, checklistRes] = await Promise.all([
    serverApi.get(`/v1/products/${productId}`, orgId),
    serverApi.get(`/v1/products/${productId}/compliance-checklist`, orgId),
  ]);

  if (!productRes.data) notFound();

  const product = productRes.data as any;
  const data = checklistRes.data as any;
  const checklist = data?.checklist || [];
  const progress = data?.progress || { completed: 0, total: 0, percentage: 0 };

  return (
    <PageLayout>
      <PageHeader
        title={t('complianceChecklist')}
        description={`${product.name} - CRA Art. 10-15`}
      />

      {/* Progress bar */}
      <div className="mb-6">
        <div className="mb-1 flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t('complianceProgress')}</span>
          <span className="font-medium">{progress.percentage}%</span>
        </div>
        <div className="h-3 w-full rounded-full bg-muted">
          <div
            className={`h-3 rounded-full transition-all ${
              progress.percentage === 100
                ? 'bg-green-500'
                : progress.percentage > 50
                  ? 'bg-primary'
                  : 'bg-yellow-500'
            }`}
            style={{ width: `${progress.percentage}%` }}
          />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          {progress.completed} / {progress.total} {t('itemsCompleted')}
        </p>
      </div>

      {/* Checklist items */}
      <div className="space-y-3">
        {checklist.map((item: any) => (
          <ChecklistItem
            key={item.id}
            item={item}
            productId={productId}
            orgId={orgId}
          />
        ))}
      </div>
    </PageLayout>
  );
}
