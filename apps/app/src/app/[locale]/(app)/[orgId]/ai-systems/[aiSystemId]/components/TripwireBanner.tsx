import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';

/**
 * Surfaces unreviewed substantial-modification verdicts on the AI system page.
 *
 * Rendered only when there is something to act on. A banner that is always
 * present is wallpaper — the whole design of the change ledger (a lone commit
 * stays `minor`, free text escalates rather than guessing) exists so that this
 * appearing actually means something.
 */
export async function TripwireBanner({
  orgId,
  aiSystemId,
}: {
  orgId: string;
  aiSystemId: string;
}) {
  const t = await getTranslations('aiSystems.changes');

  const res = await serverApi.get(
    `/v1/ai-systems/${aiSystemId}/changes`,
    orgId,
  );
  const entries = (res.data ?? []) as Array<{
    verdict: string;
    reviewedAt: string | null;
  }>;

  const unreviewed = entries.filter(
    (e) =>
      !e.reviewedAt && (e.verdict === 'substantial' || e.verdict === 'needs_review'),
  );
  if (unreviewed.length === 0) return null;

  const hasSubstantial = unreviewed.some((e) => e.verdict === 'substantial');

  return (
    <div
      className={`flex flex-col gap-2 rounded-lg border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${
        hasSubstantial
          ? 'border-destructive/30 bg-destructive/5'
          : 'border-warning/30 bg-warning/5'
      }`}
    >
      <div className="space-y-1">
        <p
          className={`text-sm font-medium ${
            hasSubstantial ? 'text-destructive' : 'text-warning-foreground'
          }`}
        >
          {hasSubstantial ? t('banner.substantialTitle') : t('banner.reviewTitle')}
        </p>
        <p className="text-xs text-muted-foreground">
          {hasSubstantial
            ? t('banner.substantialBody', { count: unreviewed.length })
            : t('banner.reviewBody', { count: unreviewed.length })}
        </p>
      </div>
      <Link
        href={`/${orgId}/ai-systems/${aiSystemId}/changes`}
        className="shrink-0 text-sm font-medium hover:underline"
      >
        {t('banner.action')} →
      </Link>
    </div>
  );
}
