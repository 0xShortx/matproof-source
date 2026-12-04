import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { GovernanceForm } from './components/GovernanceForm';

export default async function GovernancePage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const res = await serverApi.get('/v1/csrd/own/governance/2025', orgId);
  const governance = res.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={t('governance.title')}
        description={t('governance.description')}
      />

      <GovernanceForm governance={governance} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('governance.title'),
  };
}
