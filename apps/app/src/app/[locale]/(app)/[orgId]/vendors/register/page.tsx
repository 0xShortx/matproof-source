import type { SearchParams } from '@/types';
import { PageHeader, PageLayout } from '@matproof/ui';
import { SecondaryMenu } from '@matproof/ui/secondary-menu';
import { ExportCsvButton } from './components/ExportCsvButton';
import { RegisterTable } from './components/RegisterTable';
import { getRegisterVendors } from './data/queries';
import { registerSearchParamsCache } from './data/validations';

export default async function Page({
  searchParams,
  params,
}: {
  searchParams: SearchParams;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const parsedSearchParams = await registerSearchParamsCache.parse(searchParams);
  const vendorsResult = await getRegisterVendors(orgId, parsedSearchParams);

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
      <PageLayout
        header={
          <PageHeader
            title="DORA Art. 28 Register"
            actions={<ExportCsvButton />}
          />
        }
      >
        <RegisterTable vendors={vendorsResult.data} orgId={orgId} />
      </PageLayout>
    </>
  );
}
