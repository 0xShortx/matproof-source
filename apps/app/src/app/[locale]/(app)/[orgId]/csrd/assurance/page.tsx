import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { AssuranceForm } from './components/AssuranceForm';

interface AssuranceData {
  id: string;
  reportingYear: number;
  assuranceProvider: string;
  assuranceLevel: string;
  status: string;
  scope: string | null;
  findings: unknown;
  certificateS3Key: string | null;
  engagementLetterS3Key: string | null;
  startDate: string | null;
  completedDate: string | null;
  notes: string | null;
}

export default async function AssurancePage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const res = await serverApi.get<{ data: AssuranceData }>(
    '/v1/csrd/own/assurance/2025',
    orgId,
  );

  const assurance = (res.data as any)?.data ?? null;

  return (
    <PageLayout>
      <PageHeader
        title={t('assurance.title')}
        description={t('assurance.description')}
      />

      <AssuranceForm assurance={assurance} orgId={orgId} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('assurance.title'),
  };
}
