import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { GhgForm } from './components/GhgForm';

export default async function GhgPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const res = await serverApi.get('/v1/csrd/own/ghg/2025', orgId);
  const ghg = res.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('ghg.title')}
        description={t('ghg.description')}
      />

      <GhgForm ghg={ghg} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('ghg.title'),
  };
}
