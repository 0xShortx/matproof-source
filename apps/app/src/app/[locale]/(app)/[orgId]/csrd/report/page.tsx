import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReportExporter } from './ReportExporter';

export default async function ReportPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  return (
    <PageLayout>
      <PageHeader
        title={t('report.title')}
        description={t('report.description')}
      />

      <ReportExporter orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('report.title'),
  };
}
