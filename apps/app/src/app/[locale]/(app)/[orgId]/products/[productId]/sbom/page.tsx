import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { SbomViewer } from '../components/SbomViewer';
import { UploadSbomSheet } from '../components/UploadSbomSheet';

export default async function SbomPage(props: {
  params: Promise<{ orgId: string; productId: string }>;
}) {
  const { orgId, productId } = await props.params;
  const t = await getTranslations('products');

  const res = await serverApi.get(`/v1/products/${productId}/sboms`, orgId);
  const sboms = (res.data as any)?.data || [];

  return (
    <PageLayout>
      <PageHeader
        title={t('sbom')}
        description={t('sbomDescription')}
        actions={<UploadSbomSheet productId={productId} orgId={orgId} />}
      />
      <SbomViewer sboms={sboms} />
    </PageLayout>
  );
}
