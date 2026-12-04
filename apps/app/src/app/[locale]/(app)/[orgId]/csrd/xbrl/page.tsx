import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { XbrlViewer } from './XbrlViewer';

interface XbrlDataPoint {
  xbrlTag: string;
  esrsRef: string;
  label: string;
  value: string | number | boolean | null;
  unit?: string;
}

interface XbrlReport {
  status: string;
  taxonomyVersion: string;
  note: string;
  organization: { id: string; name: string };
  reportingPeriod: { startDate: string; endDate: string };
  dataPoints: XbrlDataPoint[];
  '@context': Record<string, string>;
}

export default async function XbrlPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('csrdOwn');

  const res = await serverApi.get<{ data: XbrlReport }>(
    '/v1/csrd/own/xbrl/2025',
    orgId,
  );

  const xbrlData = (res.data as any)?.data ?? null;

  return (
    <PageLayout>
      <PageHeader
        title={t('xbrl.title')}
        description={t('xbrl.description')}
      />

      <XbrlViewer xbrlData={xbrlData} />
    </PageLayout>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('csrdOwn');
  return {
    title: t('xbrl.title'),
  };
}
