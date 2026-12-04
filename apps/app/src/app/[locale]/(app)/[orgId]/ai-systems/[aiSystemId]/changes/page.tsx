import { PageHeader, PageLayout } from '@matproof/ui';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';
import {
  ChangeLedgerList,
  type ChangeLedgerEntry,
} from './components/ChangeLedgerList';

/**
 * Change ledger for one AI system.
 *
 * Art. 111 grandfathers a high-risk system only while its design is unchanged,
 * so this page answers the provider's live question: did anything we did void
 * that? Entries are append-only; the only action here is a human sign-off.
 */
export default async function ChangesPage(props: {
  params: Promise<{ orgId: string; aiSystemId: string }>;
}) {
  const { orgId, aiSystemId } = await props.params;
  const t = await getTranslations('aiSystems.changes');

  const [aiSystemRes, changesRes] = await Promise.all([
    serverApi.get(`/v1/ai-systems/${aiSystemId}`, orgId),
    serverApi.get(`/v1/ai-systems/${aiSystemId}/changes`, orgId),
  ]);

  if (!aiSystemRes.data) notFound();
  const aiSystem = aiSystemRes.data as { id: string; name: string };
  const entries = (changesRes.data ?? []) as ChangeLedgerEntry[];

  const unreviewed = entries.filter(
    (e) =>
      !e.reviewedAt && (e.verdict === 'substantial' || e.verdict === 'needs_review'),
  );
  const substantial = entries.filter((e) => e.verdict === 'substantial').length;

  return (
    <PageLayout>
      <PageHeader
        title={t('title')}
        description={`${aiSystem.name} — ${t('subtitle')}`}
        actions={
          <Link
            href={`/${orgId}/ai-systems/${aiSystemId}`}
            className="text-sm text-muted-foreground hover:underline"
          >
            ← {t('backToAiSystem')}
          </Link>
        }
      />

      <div className="space-y-6">
        <section className="flex flex-wrap items-center gap-4 rounded-lg border p-4">
          <Stat label={t('stats.total')} value={entries.length} />
          <Stat label={t('stats.substantial')} value={substantial} />
          <Stat
            label={t('stats.awaitingReview')}
            value={unreviewed.length}
            emphasis={unreviewed.length > 0}
          />
        </section>

        {unreviewed.length > 0 && (
          <p className="rounded-md border border-warning/30 bg-warning/5 px-4 py-3 text-sm text-warning-foreground">
            {t('tripwire', { count: unreviewed.length })}
          </p>
        )}

        <ChangeLedgerList
          orgId={orgId}
          aiSystemId={aiSystemId}
          entries={entries}
        />
      </div>
    </PageLayout>
  );
}

function Stat({
  label,
  value,
  emphasis,
}: {
  label: string;
  value: number;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-24">
      <p
        className={`text-2xl font-semibold ${emphasis ? 'text-warning-foreground' : ''}`}
      >
        {value}
      </p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  );
}
