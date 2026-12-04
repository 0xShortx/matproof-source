import { Alert, Badge, Card, CardContent, CardHeader, CardTitle, PageHeader, PageLayout, Stack, Text } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';

export default async function AuditDashboardPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;

  const [overviewRes, readinessRes] = await Promise.all([
    serverApi.get(`/v1/audit-dashboard/overview`, orgId),
    serverApi.get(`/v1/audit-dashboard/readiness`, orgId),
  ]);

  const overview = overviewRes.data as any;
  const readiness = readinessRes.data as any;

  return (
    <PageLayout>
      <Stack gap="lg">
        <PageHeader title="Audit Dashboard" />

        <Alert variant="info" title="Beta" description="Audit dashboard metrics and readiness scores are in beta. Data may be approximate." />

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <KPICard
            title="Findings"
            value={overview?.findings?.total ?? 0}
            subtitle={`${overview?.findings?.overdue ?? 0} overdue`}
            tone="alert"
          />
          <KPICard
            title="Corrective Actions"
            value={overview?.correctiveActions?.total ?? 0}
            subtitle={`${overview?.correctiveActions?.overdue ?? 0} overdue`}
            tone="warn"
          />
          <KPICard
            title="Evidence Completion"
            value={`${overview?.tasks?.completionRate ?? 0}%`}
            subtitle={`${overview?.tasks?.completed ?? 0}/${overview?.tasks?.total ?? 0} tasks`}
            tone="info"
          />
          <KPICard
            title="Readiness Score"
            value={`${readiness?.score ?? 0}%`}
            subtitle="Overall audit readiness"
            tone="positive"
          />
        </div>

        {/* Findings by Severity */}
        {overview?.findings && (
          <Card>
            <CardHeader>
              <CardTitle>Findings by Severity</CardTitle>
            </CardHeader>
            <CardContent>
              <Stack gap="sm">
                <div className="flex gap-3">
                  {Object.entries(overview.findings.bySeverity || {}).map(([severity, count]) => (
                    <SeverityBadge key={severity} severity={severity} count={count as number} />
                  ))}
                </div>
                {overview.findings.avgResolutionDays !== null && (
                  <Text size="xs" variant="muted">
                    Average resolution: {overview.findings.avgResolutionDays} days
                  </Text>
                )}
              </Stack>
            </CardContent>
          </Card>
        )}

        {/* Readiness Breakdown */}
        {readiness?.breakdown && (
          <Card>
            <CardHeader>
              <CardTitle>Readiness Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <Stack gap="sm">
                {Object.entries(readiness.breakdown).map(([area, data]: [string, any]) => (
                  <div key={area} className="flex items-center justify-between">
                    <Text size="sm" as="span">{area}</Text>
                    <div className="flex items-center gap-2">
                      <div className="h-2 w-32 rounded-full bg-muted">
                        <div
                          className="h-2 rounded-full bg-primary"
                          style={{ width: `${data.score}%` }}
                        />
                      </div>
                      <Text size="xs" variant="muted" as="span">
                        {data.score}% ({data.weight}%)
                      </Text>
                    </div>
                  </div>
                ))}
              </Stack>
            </CardContent>
          </Card>
        )}

        {/* Gap Analysis */}
        {readiness?.gaps?.length > 0 && (
          <Alert variant="warning">
            <Stack gap="sm">
              <Text weight="medium" size="sm">Gap Analysis</Text>
              <ul className="space-y-2">
                {readiness.gaps.map((gap: any, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span
                      className={`mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full ${
                        gap.priority === 'high' ? 'bg-destructive' : 'bg-warning'
                      }`}
                    />
                    <span>
                      <strong>{gap.area}:</strong> {gap.description}
                    </span>
                  </li>
                ))}
              </ul>
            </Stack>
          </Alert>
        )}
      </Stack>
    </PageLayout>
  );
}

// KPI tile — accent border in semantic color, not Tailwind raw red/blue/etc.
// alert = needs attention (red), warn = check soon (yellow), info = neutral
// status (blue→primary), positive = good (green→primary).
type KpiTone = 'alert' | 'warn' | 'info' | 'positive';

function KPICard({
  title,
  value,
  subtitle,
  tone,
}: {
  title: string;
  value: string | number;
  subtitle: string;
  tone: KpiTone;
}) {
  const accentClass: Record<KpiTone, string> = {
    alert: 'border-l-destructive',
    warn: 'border-l-warning',
    info: 'border-l-primary',
    positive: 'border-l-primary',
  };

  return (
    <Card>
      <CardContent>
        <div className={`border-l-4 ${accentClass[tone]} pl-3`}>
          <Text size="sm" variant="muted">{title}</Text>
          <Text size="lg" weight="semibold" as="p">{value}</Text>
          <Text size="xs" variant="muted">{subtitle}</Text>
        </div>
      </CardContent>
    </Card>
  );
}

function SeverityBadge({ severity, count }: { severity: string; count: number }) {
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
    <Badge variant={variant} className="capitalize">
      {severity}: {count}
    </Badge>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'Audit Dashboard' };
}
