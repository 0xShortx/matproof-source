import { PageHeader, PageLayout } from '@matproof/ui';
import { SecondaryMenu } from '@matproof/ui/secondary-menu';
import { DmaAssessmentClient } from './DmaAssessmentClient';

export default async function CsrdDmaPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const { orgId } = await params;
  const { year } = await searchParams;
  const reportingYear = year ? parseInt(year, 10) : new Date().getFullYear() - 1;

  return (
    <>
      <SecondaryMenu
        items={[
          { path: `/${orgId}/vendors`, label: 'Vendors' },
          { path: `/${orgId}/vendors/register`, label: 'DORA Register' },
          { divider: true, label: 'CSRD' },
          { path: `/${orgId}/vendors/csrd-report`, label: 'Report' },
          { path: `/${orgId}/vendors/csrd-dma`, label: 'DMA' },
        ]}
      />
      <PageLayout>
        <PageHeader title="Double Materiality Assessment" />
        <DmaAssessmentClient orgId={orgId} reportingYear={reportingYear} />
      </PageLayout>
    </>
  );
}
