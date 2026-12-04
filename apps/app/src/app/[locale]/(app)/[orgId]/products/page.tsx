import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { ProductsTable } from './components/ProductsTable';
import { CreateProductSheet } from './components/CreateProductSheet';

export default async function ProductsPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('products');

  const [productsRes, statsRes] = await Promise.all([
    serverApi.get('/v1/products', orgId),
    serverApi.get('/v1/products/stats', orgId),
  ]);

  const products = (productsRes.data as any)?.data || [];
  const stats = statsRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={<CreateProductSheet orgId={orgId} />}
      />

      {stats && stats.total > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-muted-foreground">{t('total')}:</span>{' '}
            <span className="font-medium">{stats.total || 0}</span>
          </div>
          {stats.byCraClass &&
            Object.entries(stats.byCraClass).map(([cls, count]) => (
              <div key={cls}>
                <span className={`inline-flex items-center gap-1.5 ${getCraClassColor(cls)}`}>
                  <span className="h-2 w-2 rounded-full bg-current" />
                  <span className="capitalize">{cls.replace(/_/g, ' ')}:</span>
                </span>{' '}
                <span className="font-medium">{count as number}</span>
              </div>
            ))}
        </div>
      )}

      <ProductsTable products={products} orgId={orgId} />
    </PageLayout>
  );
}

function getCraClassColor(cls: string): string {
  switch (cls) {
    case 'critical': return 'text-red-600';
    case 'class_ii': return 'text-orange-500';
    case 'class_i': return 'text-yellow-600';
    default: return 'text-muted-foreground';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('products');
  return { title: t('title') };
}
