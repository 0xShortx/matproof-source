import { Badge, Card, CardContent, EmptyCard, PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { CreateAuditReportSheet } from './components/CreateAuditReportSheet';

export default async function AuditReportsPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('auditReports');
  const res = await serverApi.get(`/v1/audit-reports`, orgId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reports = (res.data || []) as any[];

  return (
    <PageLayout>
      <PageHeader title={t('auditReports')} actions={<CreateAuditReportSheet />} />

      {reports.length === 0 ? (
        <EmptyCard
          title={t('noAuditReportsYet')}
          description={t('createReportToStart')}
        />
      ) : (
        <div className="space-y-3">
          {reports.map(
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (report: any) => (
              <Link
                key={report.id}
                href={`/${orgId}/audit-reports/${report.id}`}
                className="block transition-colors"
              >
                <Card className="transition-colors hover:bg-muted/50">
                  <CardContent className="py-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <h3 className="font-medium">{report.title}</h3>
                        {report.executiveSummary && (
                          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                            {report.executiveSummary}
                          </p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                          <span className="capitalize">{report.type?.replace(/_/g, ' ')}</span>
                          {report.version != null && (
                            <>
                              <span>&middot;</span>
                              <span>v{report.version}</span>
                            </>
                          )}
                          {report.reportDate && (
                            <>
                              <span>&middot;</span>
                              <span>{new Date(report.reportDate).toLocaleDateString()}</span>
                            </>
                          )}
                          {report.auditPeriodStart && report.auditPeriodEnd && (
                            <>
                              <span>&middot;</span>
                              <span>
                                {new Date(report.auditPeriodStart).toLocaleDateString()} –{' '}
                                {new Date(report.auditPeriodEnd).toLocaleDateString()}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <ReportStatusBadge status={report.status} />
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ),
          )}
        </div>
      )}
    </PageLayout>
  );
}

function ReportStatusBadge({ status }: { status: string }) {
  const variant = (
    {
      draft: 'secondary',
      in_review: 'warning',
      approved: 'success',
      published: 'default',
      archived: 'outline',
    } as const
  )[status as 'draft' | 'in_review' | 'approved' | 'published' | 'archived'] || 'secondary';

  return (
    <Badge variant={variant} className="shrink-0 capitalize">
      {status?.replace(/_/g, ' ')}
    </Badge>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Reports' };
}
