import { getTranslations } from 'next-intl/server';
import { serverApi } from '@/lib/server-api-client';

type FreshnessStatus = 'fresh' | 'stale' | 'never_verified' | 'invalidated';

interface SectionFreshness {
  section: string;
  status: FreshnessStatus;
  verifiedAt: string | null;
  source: string | null;
  ageDays: number | null;
}

interface FreshnessReport {
  sections: SectionFreshness[];
  score: number;
  freshCount: number;
  staleCount: number;
  neverVerifiedCount: number;
  invalidatedCount: number;
  needsAttention: boolean;
  policyDays: number;
}

function statusClass(status: FreshnessStatus): string {
  switch (status) {
    case 'fresh':
      // No --success token in the design system; primary is the brand's
      // "this is in a good state" colour.
      return 'bg-primary/10 text-primary border-primary/20';
    case 'invalidated':
      return 'bg-destructive/10 text-destructive border-destructive/20';
    case 'stale':
      return 'bg-warning/10 text-warning-foreground border-warning/30';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

/**
 * Per-section evidence freshness.
 *
 * Art. 11 requires the file to be kept up to date across the lifecycle, which
 * is a claim about each section's evidence rather than about the document row.
 * `invalidated` is the interesting state: it means a change occurred that this
 * section's evidence predates — the section may read fine and still be wrong.
 */
export async function FreshnessPanel({
  orgId,
  aiSystemId,
}: {
  orgId: string;
  aiSystemId: string;
}) {
  const t = await getTranslations('aiSystems.annexIv.freshness');

  const res = await serverApi.get(
    `/v1/ai-systems/${aiSystemId}/annex-iv/freshness`,
    orgId,
  );
  const report = res.data as FreshnessReport | null;
  if (!report || report.sections.length === 0) return null;

  const pct = Math.round(report.score * 100);

  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-medium">{t('title')}</h2>
          <p className="text-xs text-muted-foreground">
            {t('policy', { days: report.policyDays })}
          </p>
        </div>
        <div className="text-right">
          <p
            className={`text-2xl font-semibold ${
              report.needsAttention ? 'text-warning-foreground' : 'text-primary'
            }`}
          >
            {pct}%
          </p>
          <p className="text-xs text-muted-foreground">
            {t('summary', {
              fresh: report.freshCount,
              total: report.sections.length,
            })}
          </p>
        </div>
      </div>

      <ul className="divide-y rounded-md border">
        {report.sections.map((s) => (
          <li
            key={s.section}
            className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
          >
            <span className="text-xs">{t(`sections.${s.section}`)}</span>
            <div className="flex items-center gap-2">
              {s.ageDays !== null && s.status !== 'invalidated' && (
                <span className="text-[10px] text-muted-foreground">
                  {t('age', { days: s.ageDays })}
                </span>
              )}
              {s.source && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {s.source}
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusClass(s.status)}`}
              >
                {t(`status.${s.status}`)}
              </span>
            </div>
          </li>
        ))}
      </ul>

      {report.invalidatedCount > 0 && (
        <p className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
          {t('invalidatedNotice', { count: report.invalidatedCount })}
        </p>
      )}
    </section>
  );
}
