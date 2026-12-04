import {
  Badge,
  Button,
  Card,
  CardContent,
  EmptyCard,
  PageHeader,
  PageLayout,
} from '@matproof/ui';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { serverApi } from '@/lib/server-api-client';
import { VerifyChainButton } from './components/VerifyChainButton';

export default async function AuditTrailPage(props: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ page?: string; entityType?: string; userId?: string }>;
}) {
  const { orgId } = await props.params;
  const searchParams = await props.searchParams;
  const page = Number(searchParams.page) || 1;
  const perPage = 50;

  const t = await getTranslations('auditTrail');
  const tCommon = await getTranslations('common');

  const queryParams = new URLSearchParams({
    page: String(page),
    perPage: String(perPage),
  });
  if (searchParams.entityType) queryParams.set('entityType', searchParams.entityType);
  if (searchParams.userId) queryParams.set('userId', searchParams.userId);

  const [trailRes, statsRes] = await Promise.all([
    serverApi.get(`/v1/audit-trail?${queryParams.toString()}`, orgId),
    serverApi.get(`/v1/audit-trail/stats`, orgId),
  ]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const trail = trailRes.data as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const stats = statsRes.data as any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const entries: any[] = trail?.data || [];
  const total = trail?.total || 0;
  const totalPages = Math.ceil(total / perPage);

  // API returns byEntityType as Array<{ entityType, count }>
  const entityTypeBuckets: Array<{ entityType: string | null; count: number }> = Array.isArray(
    stats?.byEntityType,
  )
    ? stats.byEntityType
    : [];

  const buildPageHref = (p: number) => {
    const next = new URLSearchParams(queryParams);
    next.set('page', String(p));
    return `/${orgId}/audit-trail?${next.toString()}`;
  };

  return (
    <PageLayout>
      <PageHeader title={t('title')} actions={<VerifyChainButton orgId={orgId} />} />

      {/* Stats summary */}
      {stats && (
        <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <div>
            <span className="text-muted-foreground">{t('totalEntries')}</span>{' '}
            <span className="font-medium">{(stats.totalEntries ?? 0).toLocaleString()}</span>
          </div>
          <div>
            <span className="text-muted-foreground">{t('last30Days')}</span>{' '}
            <span className="font-medium">{(stats.last30Days ?? 0).toLocaleString()}</span>
          </div>
        </div>
      )}

      {/* Entity-type filter chips */}
      {entityTypeBuckets.length > 0 && (
        <div className="mb-6 flex flex-wrap gap-2">
          <FilterChip
            href={`/${orgId}/audit-trail`}
            active={!searchParams.entityType}
            label={tCommon('all')}
          />
          {entityTypeBuckets
            .filter((b) => b.entityType)
            .map((b) => {
              const type = b.entityType as string;
              return (
                <FilterChip
                  key={type}
                  href={`/${orgId}/audit-trail?entityType=${type}`}
                  active={searchParams.entityType === type}
                  label={`${type.replace(/_/g, ' ')} (${b.count})`}
                />
              );
            })}
        </div>
      )}

      {/* Trail table */}
      {entries.length === 0 ? (
        <EmptyCard title={t('noEntries')} description={t('noEntriesDescription')} />
      ) : (
        <Card className="overflow-hidden">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/50 text-xs uppercase tracking-wider text-muted-foreground">
                    <th className="px-4 py-2.5 text-left font-medium">{t('timestamp')}</th>
                    <th className="px-4 py-2.5 text-left font-medium">{t('user')}</th>
                    <th className="px-4 py-2.5 text-left font-medium">{t('entity')}</th>
                    <th className="px-4 py-2.5 text-left font-medium">{t('action')}</th>
                    <th className="px-4 py-2.5 text-left font-medium">{t('details')}</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const ts = entry.timestamp ? new Date(entry.timestamp) : null;
                    const tsLabel = ts && !isNaN(ts.getTime()) ? ts.toLocaleString() : '—';
                    const userLabel = entry.user?.name || entry.user?.email || '—';
                    // Some legacy rows persist `data` as a JSON string instead
                    // of a JSON object (older seed bug — see seed-demo*.ts).
                    let dataObj: { action?: string } | null = null;
                    if (entry.data && typeof entry.data === 'object') {
                      dataObj = entry.data;
                    } else if (typeof entry.data === 'string') {
                      try {
                        dataObj = JSON.parse(entry.data);
                      } catch {
                        dataObj = null;
                      }
                    }
                    const action = dataObj?.action || '—';
                    return (
                      <tr key={entry.id} className="border-b last:border-0 hover:bg-muted/30">
                        <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                          {tsLabel}
                        </td>
                        <td className="px-4 py-2.5">{userLabel}</td>
                        <td className="px-4 py-2.5">
                          {entry.entityType ? (
                            <Badge variant="tag" className="capitalize">
                              {entry.entityType.replace(/_/g, ' ')}
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="px-4 py-2.5 capitalize">{action}</td>
                        <td className="max-w-xs truncate px-4 py-2.5 text-muted-foreground">
                          {entry.description || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {t('pageOf', { page, total: totalPages })}{' '}
            <span className="text-xs">({t('entriesCount', { count: total })})</span>
          </p>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm" disabled={page <= 1}>
              <Link href={buildPageHref(page - 1)} aria-disabled={page <= 1}>
                {tCommon('previous')}
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm" disabled={page >= totalPages}>
              <Link href={buildPageHref(page + 1)} aria-disabled={page >= totalPages}>
                {tCommon('next')}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </PageLayout>
  );
}

function FilterChip({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors ${
        active
          ? 'bg-primary text-primary-foreground'
          : 'bg-muted text-muted-foreground hover:bg-muted/70'
      }`}
    >
      {label}
    </Link>
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('auditTrail');
  return { title: t('title') };
}
