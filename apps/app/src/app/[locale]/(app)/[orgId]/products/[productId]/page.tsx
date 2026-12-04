import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import { serverApi } from '@/lib/server-api-client';
import { getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { ExportReportButton } from './components/ExportReportButton';

export default async function ProductDetailPage(props: {
  params: Promise<{ orgId: string; productId: string }>;
}) {
  const { orgId, productId } = await props.params;
  const t = await getTranslations('products');

  const res = await serverApi.get(`/v1/products/${productId}`, orgId);
  if (!res.data) notFound();
  const product = res.data as any;

  return (
    <PageLayout>
      <div className="flex items-center justify-between">
        <PageHeader title={product.name} description={product.description || undefined} />
        <ExportReportButton productId={productId} orgId={orgId} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Overview */}
          <section className="rounded-lg border p-6">
            <h3 className="mb-4 text-base font-semibold">{t('overview')}</h3>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">{t('version')}:</span>
                <p className="font-medium">{product.version || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('craClass')}:</span>
                <p className="font-medium capitalize">{(product.craClass || '').replace(/_/g, ' ')}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('supportPeriod')}:</span>
                <p className="font-medium">{product.supportPeriodYears} years</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('securityContact')}:</span>
                <p className="font-medium">{product.securityContactEmail || '-'}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('status')}:</span>
                <p className="font-medium capitalize">{(product.status || '').replace(/_/g, ' ')}</p>
              </div>
              <div>
                <span className="text-muted-foreground">{t('releaseDate')}:</span>
                <p className="font-medium">{product.releaseDate ? new Date(product.releaseDate).toLocaleDateString() : '-'}</p>
              </div>
            </div>
          </section>

          {/* Quick links */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Link href={`/${orgId}/products/${productId}/sbom`} className="rounded-lg border p-4 hover:bg-muted/50">
              <h4 className="font-semibold">{t('sbom')}</h4>
              <p className="text-sm text-muted-foreground">{product.sboms?.length || 0} {t('sbomsUploaded')}</p>
            </Link>
            <Link href={`/${orgId}/products/${productId}/vulnerabilities`} className="rounded-lg border p-4 hover:bg-muted/50">
              <h4 className="font-semibold">{t('vulnerabilities')}</h4>
              <p className="text-sm text-muted-foreground">
                <span className={product.vulnerabilities?.length ? 'text-red-600 font-medium' : ''}>
                  {product.vulnerabilities?.length || 0}
                </span> {t('vulnsFound')}
              </p>
            </Link>
            <Link href={`/${orgId}/products/${productId}/compliance`} className="rounded-lg border p-4 hover:bg-muted/50">
              <h4 className="font-semibold">{t('complianceChecklist')}</h4>
              <p className="text-sm text-muted-foreground">{t('craArticles10to15')}</p>
            </Link>
            <Link href={`/${orgId}/products/${productId}/security-updates`} className="rounded-lg border p-4 hover:bg-muted/50">
              <h4 className="font-semibold">{t('securityUpdates')}</h4>
              <p className="text-sm text-muted-foreground">
                {product.securityUpdates?.length || 0} {t('updatesReleased')}
              </p>
            </Link>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          <section className="rounded-lg border p-4">
            <h4 className="mb-3 text-sm font-semibold">{t('complianceDetails')}</h4>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">{t('conformityStatus')}</dt>
                <dd className="font-medium capitalize">{(product.conformityStatus || '').replace(/_/g, ' ')}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('ceMarking')}</dt>
                <dd className="font-medium">{product.ceMarkingApplied ? 'Applied' : 'Not applied'}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{t('endOfSupport')}</dt>
                <dd className="font-medium">{product.endOfSupportDate ? new Date(product.endOfSupportDate).toLocaleDateString() : '-'}</dd>
              </div>
            </dl>
          </section>

          {product.incidents?.length > 0 && (
            <section className="rounded-lg border p-4">
              <h4 className="mb-3 text-sm font-semibold">{t('relatedIncidents')}</h4>
              <ul className="space-y-2">
                {product.incidents.map((inc: any) => (
                  <li key={inc.id} className="text-sm">
                    <span className="font-medium">{inc.title}</span>
                    <span className="ml-2 text-xs text-muted-foreground capitalize">{inc.severity}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </div>
    </PageLayout>
  );
}

export async function generateMetadata(props: {
  params: Promise<{ orgId: string; productId: string }>;
}): Promise<Metadata> {
  const { orgId, productId } = await props.params;
  const res = await serverApi.get(`/v1/products/${productId}`, orgId);
  return { title: (res.data as any)?.name || 'Product' };
}
