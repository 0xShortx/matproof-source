import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { DoraClassificationCard } from './components/DoraClassificationCard';
import { IncidentTimeline } from './components/IncidentTimeline';
import { BaFinReportPanel } from './components/BaFinReportPanel';
import { IncidentResponseSheet } from './components/IncidentResponseSheet';
import { IncidentVendorLink } from './components/IncidentVendorLink';
import { format } from 'date-fns';

export default async function IncidentDetailPage(props: {
  params: Promise<{ orgId: string; incidentId: string }>;
}) {
  const { orgId, incidentId } = await props.params;
  const t = await getTranslations('incidentManagement');

  const [res, vendorsRes] = await Promise.all([
    serverApi.get(`/v1/incidents/${incidentId}`, orgId),
    serverApi.get(`/v1/vendors`, orgId),
  ]);
  const incident = res.data as any;
  const vendors: { id: string; name: string }[] = (
    ((vendorsRes.data as any)?.data ?? []) as Array<{ id: string; name: string }>
  ).map((vendor) => ({ id: vendor.id, name: vendor.name }));

  if (!incident) {
    notFound();
  }

  return (
    <PageLayout>
      <PageHeader title={incident.title} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="space-y-6 lg:col-span-2">
          {/* Status & Severity Badges */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={incident.status} />
            <SeverityBadge severity={incident.severity} />
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize">
              {incident.category?.replace(/_/g, ' ')}
            </span>
            {incident.bafinReportRequired && (
              <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                {t('bafinReportingRequired')}
              </span>
            )}
            <div className="ml-auto">
              <IncidentResponseSheet
                incidentId={incidentId}
                initial={{
                  status: incident.status,
                  rootCause: incident.rootCause ?? null,
                  containmentActions: incident.containmentActions ?? null,
                  resolutionNotes: incident.resolutionNotes ?? null,
                  lessonsLearned: incident.lessonsLearned ?? null,
                  actualRecoveryTime: incident.actualRecoveryTime ?? null,
                }}
              />
            </div>
          </div>

          {/* Description */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-2 text-sm font-medium text-muted-foreground">{t('description')}</h3>
            <p className="text-sm whitespace-pre-wrap">{incident.description}</p>
          </div>

          {/* DORA Art. 18 classification (RTS-aligned) */}
          <DoraClassificationCard orgId={orgId} incidentId={incidentId} />

          {/* Impact Assessment */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{t('impactAssessment')}</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              {incident.affectedServices && (
                <div>
                  <span className="text-muted-foreground">{t('affectedServices')}:</span>
                  <p className="font-medium">{incident.affectedServices}</p>
                </div>
              )}
              {incident.affectedClientsEstimate != null && (
                <div>
                  <span className="text-muted-foreground">{t('clientsAffected')}:</span>
                  <p className="font-medium">{incident.affectedClientsEstimate.toLocaleString()}</p>
                </div>
              )}
              {incident.geographicSpread && (
                <div>
                  <span className="text-muted-foreground">{t('geographicSpread')}:</span>
                  <p className="font-medium">{incident.geographicSpread}</p>
                </div>
              )}
              {incident.economicImpact && (
                <div>
                  <span className="text-muted-foreground">{t('economicImpact')}:</span>
                  <p className="font-medium">€{Number(incident.economicImpact).toLocaleString()}</p>
                </div>
              )}
              <div>
                <span className="text-muted-foreground">{t('dataLoss')}:</span>
                <p className="font-medium">{incident.dataLossOccurred ? t('yes') : t('no')}</p>
              </div>
            </div>
          </div>

          {/* Root Cause & Resolution */}
          {(incident.rootCause || incident.containmentActions || incident.resolutionNotes || incident.lessonsLearned) && (
            <div className="rounded-lg border p-4">
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">{t('analysisResponse')}</h3>
              <div className="space-y-3 text-sm">
                {incident.rootCause && (
                  <div>
                    <span className="font-medium">{t('rootCause')}:</span>
                    <p className="mt-1 text-muted-foreground">{incident.rootCause}</p>
                  </div>
                )}
                {incident.containmentActions && (
                  <div>
                    <span className="font-medium">{t('containmentActions')}:</span>
                    <p className="mt-1 text-muted-foreground">{incident.containmentActions}</p>
                  </div>
                )}
                {incident.resolutionNotes && (
                  <div>
                    <span className="font-medium">{t('resolution')}:</span>
                    <p className="mt-1 text-muted-foreground">{incident.resolutionNotes}</p>
                  </div>
                )}
                {incident.lessonsLearned && (
                  <div>
                    <span className="font-medium">{t('lessonsLearned')}:</span>
                    <p className="mt-1 text-muted-foreground">{incident.lessonsLearned}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* RTO/RPO */}
          {(incident.recoveryTimeObjective || incident.recoveryPointObjective || incident.actualRecoveryTime) && (
            <div className="rounded-lg border p-4">
              <h3 className="mb-3 text-sm font-medium text-muted-foreground">{t('recoveryMetrics')}</h3>
              <div className="grid grid-cols-3 gap-4 text-sm">
                {incident.recoveryTimeObjective && (
                  <div>
                    <span className="text-muted-foreground">{t('rto')}:</span>
                    <p className="font-medium">{incident.recoveryTimeObjective} {t('min')}</p>
                  </div>
                )}
                {incident.recoveryPointObjective && (
                  <div>
                    <span className="text-muted-foreground">{t('rpo')}:</span>
                    <p className="font-medium">{incident.recoveryPointObjective} {t('min')}</p>
                  </div>
                )}
                {incident.actualRecoveryTime && (
                  <div>
                    <span className="text-muted-foreground">{t('actualRecovery')}:</span>
                    <p className="font-medium">{incident.actualRecoveryTime} {t('min')}</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Timeline */}
          <IncidentTimeline incident={incident} />

          {/* BaFin Reporting */}
          {incident.bafinReportRequired && (
            <BaFinReportPanel incident={incident} orgId={orgId} />
          )}

          {/* Details */}
          <div className="rounded-lg border p-4">
            <h3 className="mb-3 text-sm font-medium text-muted-foreground">{t('details')}</h3>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">{t('reportedBy')}</dt>
                <dd className="font-medium">
                  {incident.reportedBy?.user?.name || incident.reportedBy?.user?.email || t('unknown')}
                </dd>
              </div>
              {incident.assignee?.user && (
                <div>
                  <dt className="text-muted-foreground">{t('assignee')}</dt>
                  <dd className="font-medium">
                    {incident.assignee.user.name || incident.assignee.user.email}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-muted-foreground mb-1">{t('relatedVendor')}</dt>
                <dd>
                  <IncidentVendorLink
                    orgId={orgId}
                    incidentId={incidentId}
                    vendors={vendors}
                    currentVendorId={incident.relatedVendorId ?? null}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('created')}</dt>
                <dd className="font-medium">{format(new Date(incident.createdAt), 'PPp')}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </PageLayout>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    open: 'bg-destructive/10 text-destructive border border-destructive/30',
    detected: 'bg-destructive/10 text-destructive border border-destructive/20',
    investigating: 'bg-warning/10 text-warning-foreground border border-warning/30',
    contained: 'bg-primary/10 text-primary border border-primary/30',
    resolved: 'bg-primary text-primary-foreground border border-primary',
    closed: 'bg-muted text-muted-foreground border border-border',
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${colors[status] || ''}`}>
      {status}
    </span>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical: 'bg-destructive/10 text-destructive border border-destructive/30',
    high: 'bg-destructive/10 text-destructive border border-destructive/20',
    medium: 'bg-warning/10 text-warning-foreground border border-warning/30',
    low: 'bg-primary/10 text-primary border border-primary/30',
  };
  return (
    <span className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${colors[severity] || ''}`}>
      {severity}
    </span>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('incidentManagement');
  return { title: t('incidentDetails') };
}
