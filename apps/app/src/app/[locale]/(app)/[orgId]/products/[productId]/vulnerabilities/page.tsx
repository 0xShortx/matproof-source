import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { VulnerabilityList } from '../components/VulnerabilityList';

export default async function VulnerabilitiesPage(props: {
  params: Promise<{ orgId: string; productId: string }>;
}) {
  const { orgId, productId } = await props.params;
  const t = await getTranslations('products');

  const res = await serverApi.get(`/v1/products/${productId}/vulnerabilities`, orgId);
  const vulnerabilities = (res.data as any)?.data || [];

  return (
    <PageLayout>
      <PageHeader
        title={t('vulnerabilities')}
        description={t('vulnDescription')}
      />
      <VulnerabilityList vulnerabilities={vulnerabilities} productId={productId} orgId={orgId} />
    </PageLayout>
  );
}
