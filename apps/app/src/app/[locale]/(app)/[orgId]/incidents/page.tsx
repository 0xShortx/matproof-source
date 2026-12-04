import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { IncidentsList } from './components/IncidentsList';
import { CreateIncidentSheet } from './components/CreateIncidentSheet';

export default async function IncidentsPage(props: {
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await props.params;
  const t = await getTranslations('incidentManagement');

  const [incidentsRes, statsRes, vendorsRes] = await Promise.all([
    serverApi.get(`/v1/incidents`, orgId),
    serverApi.get(`/v1/incidents/stats`, orgId),
    serverApi.get(`/v1/vendors`, orgId),
  ]);

  const incidents = (incidentsRes.data as any)?.data || [];
  const stats = statsRes.data as any;
  // Vendor picker options for the create sheet. The incident already stores
  // relatedVendorId; only the form was missing. See F-006.
  const vendors: { id: string; name: string }[] = (
    ((vendorsRes.data as any)?.data ?? []) as Array<{ id: string; name: string }>
  ).map((vendor) => ({ id: vendor.id, name: vendor.name }));

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        actions={<CreateIncidentSheet orgId={orgId} vendors={vendors} />}
      />

      {/* Stats Bar */}
      {stats && (
        <div className="mb-6 flex flex-wrap items-center gap-6 text-sm">
          <div>
            <span className="text-muted-foreground">{t('total')}:</span>{' '}
            <span className="font-medium">{stats.total || 0}</span>
          </div>
          {stats.bySeverity &&
            Object.entries(stats.bySeverity).map(([severity, count]) => (
              <div key={severity}>
                <span className={`inline-flex items-center gap-1.5 ${getSeverityClass(severity)}`}>
                  <span className="h-2 w-2 rounded-full bg-current" />
                  <span className="capitalize">{severity}:</span>
                </span>{' '}
                <span className="font-medium">{count as number}</span>
              </div>
            ))}
        </div>
      )}

      <IncidentsList incidents={incidents} orgId={orgId} />
    </PageLayout>
  );
}

function getSeverityClass(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'text-destructive';
    case 'high':
      return 'text-destructive';
    case 'medium':
      return 'text-warning-foreground';
    case 'low':
      return 'text-primary';
    default:
      return 'text-muted-foreground';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('incidentManagement');
  return {
    title: t('title'),
  };
}
