import { PageHeader, PageLayout } from '@matproof/ui';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';
import { CreateFriaButton } from './components/CreateFriaButton';

interface FriaRow {
  id: string;
  status: 'draft' | 'in_review' | 'approved' | 'needs_update' | 'archived';
  reasonForAssessment: 'first_use' | 'substantial_modification' | 'periodic_review';
  approvedAt: string | null;
  createdAt: string;
  approvedBy: {
    id: string;
    jobTitle: string | null;
    user: { name: string | null; email: string | null } | null;
  } | null;
}

interface FriaListResponse {
  data: FriaRow[];
  total: number;
}

export default async function FriaListPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems.fria');

  const [systemRes, friaRes] = await Promise.all([
    serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId),
    serverApi.get(
      `/v1/fria?aiSystemId=${encodeURIComponent(aiSystemId)}&pageSize=100`,
      orgId,
    ),
  ]);

  if (!systemRes.data) notFound();

  const system = systemRes.data as { name: string; riskCategory?: string };
  const friaList = (friaRes.data as FriaListResponse | null) ?? {
    data: [],
    total: 0,
  };

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={t('description')}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href={`/${orgId}/ai-systems/${aiSystemId}`}
              className="text-sm text-muted-foreground hover:underline"
            >
              ← {system.name}
            </Link>
            <CreateFriaButton aiSystemId={aiSystemId} orgId={orgId} />
          </div>
        }
      />

      <div className="space-y-4">
        <p className="text-xs text-muted-foreground">{t('subtitle')}</p>

        {friaList.data.length === 0 ? (
          <section className="rounded-lg border p-10 text-center">
            <h3 className="text-base font-semibold">{t('emptyTitle')}</h3>
            <p className="mt-2 text-sm text-muted-foreground">
              {t('emptyDescription')}
            </p>
            <div className="mt-6">
              <CreateFriaButton aiSystemId={aiSystemId} orgId={orgId} />
            </div>
          </section>
        ) : (
          <section className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">{t('table.reason')}</th>
                  <th className="px-4 py-3 text-left font-medium">{t('table.status')}</th>
                  <th className="px-4 py-3 text-left font-medium">{t('table.approver')}</th>
                  <th className="px-4 py-3 text-left font-medium">{t('table.approvedAt')}</th>
                  <th className="px-4 py-3 text-left font-medium">{t('table.createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {friaList.data.map((fria) => (
                  <tr
                    key={fria.id}
                    className="border-t hover:bg-muted/20"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/${orgId}/ai-systems/${aiSystemId}/fria/${fria.id}`}
                        className="font-medium hover:underline"
                      >
                        {t(`reason.${fria.reasonForAssessment}`)}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${friaStatusBadge(fria.status)}`}
                      >
                        {t(`status.${fria.status}`)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {fria.approvedBy?.user?.name ?? '-'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {fria.approvedAt
                        ? new Date(fria.approvedAt).toLocaleDateString()
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(fria.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </div>
    </PageLayout>
  );
}

function friaStatusBadge(status: FriaRow['status']): string {
  switch (status) {
    case 'approved':
      return 'bg-primary/10 text-primary';
    case 'in_review':
      return 'bg-warning/10 text-warning-foreground';
    case 'needs_update':
      return 'bg-destructive/10 text-destructive';
    case 'archived':
      return 'bg-muted text-muted-foreground line-through';
    case 'draft':
    default:
      return 'bg-muted text-muted-foreground';
  }
}

export async function generateMetadata(): Promise<Metadata> {
  return { title: 'FRIAs' };
}
