import { Breadcrumb } from '@matproof/design-system';
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { ReportActions } from './components/ReportActions';

export default async function AuditReportDetailPage(props: {
  params: Promise<{ orgId: string; reportId: string }>;
}) {
  const { orgId, reportId } = await props.params;
  const res = await serverApi.get(`/v1/audit-reports/${reportId}`, orgId);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const report = res.data as any;

  if (!report) {
    return (
      <PageLayout>
        <Breadcrumb
          items={[
            {
              label: 'Audit Reports',
              href: `/${orgId}/audit-reports`,
              props: { render: <Link href={`/${orgId}/audit-reports`} /> },
            },
            { label: 'Not found', isCurrent: true },
          ]}
        />
        <PageHeader title="Audit report not found" />
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            The report you&apos;re looking for doesn&apos;t exist or isn&apos;t in this organization.
          </CardContent>
        </Card>
      </PageLayout>
    );
  }

  const sections = [
    { key: 'executiveSummary', label: 'Executive Summary' },
    { key: 'scope', label: 'Scope' },
    { key: 'methodology', label: 'Methodology' },
    { key: 'systemDescription', label: 'System Description' },
    { key: 'controlEnvironment', label: 'Control Environment' },
    { key: 'findingsSummary', label: 'Findings Summary' },
    { key: 'recommendations', label: 'Recommendations' },
    { key: 'conclusion', label: 'Conclusion' },
  ];

  return (
    <PageLayout>
      <Breadcrumb
        items={[
          {
            label: 'Audit Reports',
            href: `/${orgId}/audit-reports`,
            props: { render: <Link href={`/${orgId}/audit-reports`} /> },
          },
          { label: report.title, isCurrent: true },
        ]}
      />
      <PageHeader
        title={report.title}
        actions={<ReportActions reportId={reportId} reportStatus={report.status} />}
      />

      <Alert
        variant="warning"
        title="Beta"
        description="Report generation and PDF export are in beta. Please review all generated content before distributing."
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-4 mt-6">
        {/* Sidebar */}
        <div className="space-y-4 md:col-span-1">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Report Info</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-2.5 text-sm">
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="mt-0.5">
                    <ReportStatusBadge status={report.status} />
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="capitalize">{report.type?.replace(/_/g, ' ')}</dd>
                </div>
                {report.version != null && (
                  <div>
                    <dt className="text-muted-foreground">Version</dt>
                    <dd>v{report.version}</dd>
                  </div>
                )}
                {report.reportDate && (
                  <div>
                    <dt className="text-muted-foreground">Report Date</dt>
                    <dd>{new Date(report.reportDate).toLocaleDateString()}</dd>
                  </div>
                )}
                {report.auditPeriodStart && report.auditPeriodEnd && (
                  <div>
                    <dt className="text-muted-foreground">Audit Period</dt>
                    <dd>
                      {new Date(report.auditPeriodStart).toLocaleDateString()} –{' '}
                      {new Date(report.auditPeriodEnd).toLocaleDateString()}
                    </dd>
                  </div>
                )}
                {report.preparedBy?.user && (
                  <div>
                    <dt className="text-muted-foreground">Prepared By</dt>
                    <dd>{report.preparedBy.user.name || report.preparedBy.user.email}</dd>
                  </div>
                )}
                {report.approvedBy?.user && (
                  <div>
                    <dt className="text-muted-foreground">Approved By</dt>
                    <dd>{report.approvedBy.user.name || report.approvedBy.user.email}</dd>
                  </div>
                )}
                {report.generatedAt && (
                  <div>
                    <dt className="text-muted-foreground">Last Generated</dt>
                    <dd>
                      {new Date(report.generatedAt).toLocaleDateString()}{' '}
                      {new Date(report.generatedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {/* Table of Contents */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-medium">Sections</CardTitle>
            </CardHeader>
            <CardContent>
              <nav className="space-y-1">
                {sections.map((s) => (
                  <a
                    key={s.key}
                    href={`#${s.key}`}
                    className={`block rounded px-2 py-1 text-sm transition-colors hover:bg-muted ${
                      report[s.key] ? '' : 'text-muted-foreground'
                    }`}
                  >
                    {s.label}
                    {!report[s.key] && (
                      <span className="ml-1 text-xs text-muted-foreground">(empty)</span>
                    )}
                  </a>
                ))}
              </nav>
            </CardContent>
          </Card>
        </div>

        {/* Report Content */}
        <div className="space-y-4 md:col-span-3">
          {sections.map((s) => (
            <Card key={s.key} id={s.key}>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">{s.label}</CardTitle>
              </CardHeader>
              <CardContent>
                {report[s.key] ? (
                  <div className="prose prose-sm max-w-none whitespace-pre-wrap text-foreground/90">
                    {report[s.key]}
                  </div>
                ) : (
                  <p className="text-sm italic text-muted-foreground">No content yet</p>
                )}
              </CardContent>
            </Card>
          ))}

          {/* Report Findings */}
          {report.reportFindings?.length > 0 && (
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">
                  Findings{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    ({report.reportFindings.length})
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {report.reportFindings
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    .sort((a: any, b: any) => (a.order ?? 0) - (b.order ?? 0))
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    .map((rf: any) => (
                      <div
                        key={rf.id}
                        className="flex items-center justify-between rounded-lg border bg-card p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <h4 className="truncate text-sm font-medium">
                            {rf.finding?.content?.slice(0, 80) ||
                              rf.finding?.title ||
                              'Finding'}
                          </h4>
                          {rf.reportNote && (
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {rf.reportNote}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          {rf.finding?.findingClass && (
                            <FindingClassBadge findingClass={rf.finding.findingClass} />
                          )}
                          {rf.finding?.severity && (
                            <SeverityBadge severity={rf.finding.severity} />
                          )}
                          {!rf.includeInReport && (
                            <Badge variant="secondary" className="text-xs">
                              excluded
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

// AuditReportStatus → Badge variant
function ReportStatusBadge({ status }: { status: string }) {
  const variant = (
    {
      draft: 'secondary',
      in_review: 'warning',
      approved: 'success',
      published: 'default',
      archived: 'secondary',
    } as const
  )[status as 'draft' | 'in_review' | 'approved' | 'published' | 'archived'] || 'secondary';

  return (
    <Badge variant={variant} className="capitalize">
      {status?.replace(/_/g, ' ')}
    </Badge>
  );
}

// FindingSeverity → Badge variant. Critical/high are loud, low/info are quiet.
function SeverityBadge({ severity }: { severity: string }) {
  const variant = (
    {
      critical: 'destructive',
      high: 'destructive',
      medium: 'warning',
      low: 'secondary',
      informational: 'outline',
    } as const
  )[severity as 'critical' | 'high' | 'medium' | 'low' | 'informational'] || 'secondary';

  return (
    <Badge variant={variant} className="capitalize text-xs">
      {severity}
    </Badge>
  );
}

// FindingClass (ISO/SOC audit taxonomy) → Badge variant. Major NCs are
// the strongest signal in an audit; observations and OFIs are advisory.
function FindingClassBadge({ findingClass }: { findingClass: string }) {
  const labels: Record<string, string> = {
    major_nonconformity: 'Major NC',
    minor_nonconformity: 'Minor NC',
    observation: 'Observation',
    opportunity_for_improvement: 'OFI',
    not_applicable: 'N/A',
  };
  const variant = (
    {
      major_nonconformity: 'destructive',
      minor_nonconformity: 'warning',
      observation: 'secondary',
      opportunity_for_improvement: 'outline',
      not_applicable: 'outline',
    } as const
  )[findingClass as keyof typeof labels] || 'secondary';

  return (
    <Badge variant={variant} className="text-xs">
      {labels[findingClass] || findingClass}
    </Badge>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Report' };
}
