import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SecurityUpdatesTable } from './components/SecurityUpdatesTable';
import { CreateSecurityUpdateSheet } from './components/CreateSecurityUpdateSheet';

export default async function SecurityUpdatesPage(props: {
  params: Promise<{ orgId: string; productId: string }>;
}) {
  const { orgId, productId } = await props.params;
  const t = await getTranslations('products');

  const [productRes, updatesRes] = await Promise.all([
    serverApi.get(`/v1/products/${productId}`, orgId),
    serverApi.get(`/v1/products/${productId}/security-updates`, orgId),
  ]);

  if (!productRes.data) notFound();

  const product = productRes.data as any;
  const updates = (updatesRes.data as any)?.data || [];

  return (
    <PageLayout>
      <div className="flex items-center justify-between">
        <PageHeader
          title={t('securityUpdates')}
          description={`${product.name} - CRA Art. 13`}
        />
        <CreateSecurityUpdateSheet productId={productId} orgId={orgId} />
      </div>

      <SecurityUpdatesTable updates={updates} productId={productId} orgId={orgId} />
    </PageLayout>
  );
}
