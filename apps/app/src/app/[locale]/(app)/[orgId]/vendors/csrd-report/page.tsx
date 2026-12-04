import { PageHeader, PageLayout } from '@matproof/ui';
import { SecondaryMenu } from '@matproof/ui/secondary-menu';
import { serverApi } from '@/lib/server-api-client';
import { CsrdReportDashboard } from './CsrdReportDashboard';

export default async function CsrdReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ year?: string }>;
}) {
  const { orgId } = await params;
  const { year } = await searchParams;
  const reportingYear = year ? parseInt(year, 10) : undefined;

  const res = await serverApi.get(
    `/v1/csrd/report${reportingYear ? `?year=${reportingYear}` : ''}`,
    orgId,
  );

  const report = res.data as CsrdReport | undefined;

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
      <PageHeader title="CSRD Supply Chain Report" />
      {report ? (
        <CsrdReportDashboard report={report} orgId={orgId} />
      ) : (
        <div className="rounded-lg border border-dashed bg-muted/40 p-12 text-center">
          <p className="text-sm font-medium text-foreground">No CSRD data available yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Add vendors with ESG profiles to generate your CSRD Supply Chain Report.
          </p>
        </div>
      )}
    </PageLayout>
    </>
  );
}

// ─── Shared types (used by both server and client components) ─────────────────

export interface CsrdReport {
  reportingYear: number;
  summary: {
    totalVendors: number;
    withEsgProfile: number;
    withQuestionnaire: number;
    questionnaireSubmitted: number;
    coverageRate: number;
    submissionRate: number;
    scope3TotalTco2e: number;
    sanctionsHits: number;
    sanctionsClear: number;
  };
  questionnaireStatusBreakdown: Record<string, number>;
  scope3ByCategory: Record<string, { tco2e: number; vendorCount: number }>;
  vendors: Array<{
    id: string;
    name: string;
    category: string | null;
    criticality: string | null;
    country: string | null;
    dueDiligenceStatus: string | null;
    employeeCount: number | null;
    isValueChainCapped: boolean;
    scope3TotalTco2e: number | null;
    sanctionsStatus: string | null;
    leiVerificationStatus: string | null;
    hasAntiCorruptionPolicy: boolean | null;
    hasWhistleblowerChannel: boolean | null;
    latestQuestionnaire: {
      id: string;
      questionnaireType: string;
      status: string;
      reportingYear: number;
      answeredQuestions: number;
      totalQuestions: number;
      sentToEmail: string | null;
    } | null;
  }>;
}
