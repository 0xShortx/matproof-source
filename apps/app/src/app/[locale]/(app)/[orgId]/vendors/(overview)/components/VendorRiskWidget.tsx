import { db } from '@db/server';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { getTranslations } from 'next-intl/server';

/**
 * Compact sanctions-screening summary surfaced above the vendor list.
 * Aggregates VendorEsgProfile.sanctionsStatus counts for the org so a
 * compliance owner sees risk posture at a glance without drilling into
 * each vendor.
 *
 * Renders nothing when the org has no vendors yet — the empty-state
 * AppOnboarding still takes over on first visit.
 */
export async function VendorRiskWidget({ orgId }: { orgId: string }) {
  const t = await getTranslations('vendors.sanctions');

  const [groups, totalVendors] = await Promise.all([
    db.vendorEsgProfile.groupBy({
      by: ['sanctionsStatus'],
      where: { vendor: { organizationId: orgId } },
      _count: { _all: true },
    }),
    db.vendor.count({ where: { organizationId: orgId } }),
  ]);

  if (totalVendors === 0) return null;

  const counts: Record<string, number> = Object.fromEntries(
    groups.map((g) => [g.sanctionsStatus, g._count._all]),
  );
  const clear = counts.clear ?? 0;
  const flagged = (counts.potential_match ?? 0) + (counts.confirmed_match ?? 0);
  // Vendors without an ESG profile yet (legacy pre-auto-create) count as pending
  const profiled = Object.values(counts).reduce((a, b) => a + b, 0);
  const pending = (counts.not_screened ?? 0) + (totalVendors - profiled);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t('widgetTitle')}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-4">
          <Stat label={t('statTotal')} value={totalVendors} tone="default" />
          <Stat label={t('clear')} value={clear} tone="success" />
          <Stat label={t('statPending')} value={pending} tone="muted" />
          <Stat
            label={t('statFlagged')}
            value={flagged}
            tone={flagged > 0 ? 'danger' : 'muted'}
          />
        </div>
      </CardContent>
    </Card>
  );
}

type Tone = 'default' | 'success' | 'muted' | 'danger';

function Stat({ label, value, tone }: { label: string; value: number; tone: Tone }) {
  const valueClass =
    tone === 'success'
      ? 'text-emerald-600 dark:text-emerald-500'
      : tone === 'danger'
        ? 'text-destructive'
        : tone === 'muted'
          ? 'text-muted-foreground'
          : 'text-foreground';
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className={`text-2xl font-semibold ${valueClass}`}>{value}</span>
    </div>
  );
}
