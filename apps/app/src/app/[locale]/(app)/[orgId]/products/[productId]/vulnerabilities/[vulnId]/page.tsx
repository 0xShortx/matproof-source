import { PageHeader, PageLayout } from '@matproof/ui';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EnisaTimeline } from './components/EnisaTimeline';

export default async function VulnerabilityDetailPage(props: {
  params: Promise<{ orgId: string; productId: string; vulnId: string }>;
}) {
  const { orgId, productId, vulnId } = await props.params;
  const t = await getTranslations('products');

  const [vulnsRes, timelineRes] = await Promise.all([
    serverApi.get(`/v1/products/${productId}/vulnerabilities`, orgId),
    serverApi.get(
      `/v1/products/${productId}/vulnerabilities/${vulnId}/enisa/timeline`,
      orgId,
    ),
  ]);

  const vulnerabilities = (vulnsRes.data as any)?.data || [];
  const vuln = vulnerabilities.find((v: any) => v.id === vulnId);

  if (!vuln) notFound();

  const timeline = timelineRes.data as any;

  return (
    <PageLayout>
      <PageHeader
        title={vuln.cveId || vuln.osvId || vuln.title || 'Vulnerability'}
        description={vuln.title || undefined}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Main content */}
        <div className="space-y-6 lg:col-span-2">
          {/* Vulnerability Details */}
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">
              {t('vulnDetails')}
            </h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">CVE ID:</span>
                <p className="font-mono font-medium">{vuln.cveId || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">OSV ID:</span>
                <p className="font-mono font-medium">{vuln.osvId || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('package')}:</span>
                <p className="font-medium">
                  {vuln.packageName || '-'}
                  {vuln.packageVersion && (
                    <span className="text-muted-foreground">
                      @{vuln.packageVersion}
                    </span>
                  )}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('severity')}:</span>
                <p>
                  <SeverityBadge severity={vuln.severity} />
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">CVSS:</span>
                <p className="font-medium">
                  {vuln.cvssScore?.toFixed(1) || '-'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('status')}:</span>
                <p className="font-medium capitalize">
                  {(vuln.status || '').replace(/_/g, ' ')}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">VEX:</span>
                <p className="font-medium capitalize">
                  {vuln.vexStatus?.replace(/_/g, ' ') || '-'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t('fixedInVersion')}:
                </span>
                <p className="font-medium">
                  {vuln.fixedInVersion || '-'}
                  {vuln.patchAvailable && (
                    <span className="ml-2 inline-flex items-center rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700 dark:bg-green-900/30 dark:text-green-400">
                      {t('patchAvailable')}
                    </span>
                  )}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t('discoveredAt')}:
                </span>
                <p className="font-medium">
                  {vuln.discoveredAt
                    ? new Date(vuln.discoveredAt).toLocaleDateString()
                    : '-'}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">
                  {t('resolvedAt')}:
                </span>
                <p className="font-medium">
                  {vuln.resolvedAt
                    ? new Date(vuln.resolvedAt).toLocaleDateString()
                    : '-'}
                </p>
              </div>
            </div>
            {vuln.description && (
              <div className="mt-4 border-t pt-4">
                <p className="text-sm text-muted-foreground">
                  {vuln.description}
                </p>
              </div>
            )}
          </section>

          {/* ENISA Notification Workflow */}
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">
              {t('enisaNotification')}
            </h3>
            {timeline ? (
              <EnisaTimeline
                timeline={timeline}
                productId={productId}
                vulnId={vulnId}
                orgId={orgId}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                {t('enisaTimelineUnavailable')}
              </p>
            )}
          </section>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <section className="rounded-lg border p-4">
            <h4 className="mb-3 text-sm font-semibold">
              {t('enisaStatus')}
            </h4>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">{t('status')}</dt>
                <dd className="font-medium capitalize">
                  {(vuln.enisaStatus || 'not_required').replace(/_/g, ' ')}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">
                  {t('reportedToEnisa')}
                </dt>
                <dd className="font-medium">
                  {vuln.reportedToEnisa ? t('yes') : t('no')}
                </dd>
              </div>
              {vuln.enisaReferenceNumber && (
                <div>
                  <dt className="text-muted-foreground">
                    {t('referenceNumber')}
                  </dt>
                  <dd className="font-mono font-medium">
                    {vuln.enisaReferenceNumber}
                  </dd>
                </div>
              )}
              {vuln.enisaReportedAt && (
                <div>
                  <dt className="text-muted-foreground">
                    {t('reportedAt')}
                  </dt>
                  <dd className="font-medium">
                    {new Date(vuln.enisaReportedAt).toLocaleDateString()}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>
    </PageLayout>
  );
}

function SeverityBadge({ severity }: { severity: string }) {
  const colors: Record<string, string> = {
    critical:
      'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    high: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400',
    medium:
      'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400',
    low: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    none: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    unknown:
      'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${colors[severity] || colors.unknown}`}
    >
      {severity}
    </span>
  );
}
