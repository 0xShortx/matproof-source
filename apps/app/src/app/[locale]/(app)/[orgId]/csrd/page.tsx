import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { CsrdHub } from './components/CsrdHub';

export default async function CsrdPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const progressRes = await serverApi.get(
    '/v1/csrd/own/disclosures/progress?year=2025',
    orgId,
  );

  const progress = progressRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('hubTitle')}
        description={t('hubDescription')}
      />

      <CsrdHub orgId={orgId} progress={progress} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('hubTitle'),
  };
}
