import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { DisclosureEditor } from './components/DisclosureEditor';

export default async function DisclosureDetailPage(props: {
  params: Promise<{ orgId: string; id: string }>;
}) {
  const { orgId, id } = await props.params;
  const t = await getTranslations('csrdOwn');

  const res = await serverApi.get(`/v1/csrd/own/disclosures/${id}`, orgId);
  const disclosure = res.data as any;

  if (!disclosure) {
    notFound();
  }

  return (
    <PageLayout>
      <PageHeader
        title={`${disclosure.disclosureRef} - ${disclosure.title}`}
        description={`${disclosure.esrsStandard} | ${t('disclosures.reportingYear')}: ${disclosure.reportingYear}`}
      />

      <DisclosureEditor disclosure={disclosure} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('disclosures.editorTitle'),
  };
}
