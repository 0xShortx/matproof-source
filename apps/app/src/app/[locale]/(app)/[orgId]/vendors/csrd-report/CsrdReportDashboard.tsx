'use client';

import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import { env } from '@/env.mjs';
import { Link } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import type { CsrdReport } from './page';

const SCOPE3_CAT_KEYS: Record<string, string> = {
  upstream_purchased_goods: 'scope3Cat1',
  upstream_capital_goods: 'scope3Cat2',
  upstream_fuel_energy: 'scope3Cat3',
  upstream_transport: 'scope3Cat4',
  upstream_waste: 'scope3Cat5',
  business_travel: 'scope3Cat6',
  employee_commuting: 'scope3Cat7',
  upstream_leased_assets: 'scope3Cat8',
  downstream_transport: 'scope3Cat9',
  processing_sold_products: 'scope3Cat10',
  use_sold_products: 'scope3Cat11',
  end_of_life_treatment: 'scope3Cat12',
  downstream_leased_assets: 'scope3Cat13',
  franchises: 'scope3Cat14',
  investments: 'scope3Cat15',
};

const Q_TYPE_KEYS: Record<string, string> = {
  tier1_screening: 'qTypeTier1',
  vsme_basic: 'qTypeVsme',
  full_due_diligence: 'qTypeFullDd',
  climate_specific: 'qTypeClimate',
};

function getStatusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' | 'warning' | 'success' {
  switch (status) {
    case 'completed':
    case 'submitted':
    case 'clear':
    case 'cleared':
      return 'success';
    case 'in_progress':
    case 'under_review':
    case 'potential_match':
    case 'screened_manual':
      return 'warning';
    case 'overdue':
    case 'flagged':
    case 'confirmed_match':
      return 'destructive';
    case 'sent':
      return 'default';
    default:
      return 'secondary';
  }
}

function KpiCard({
  title,
  value,
  sub,
  accent,
}: {
  title: string;
  value: string | number;
  sub?: string;
  accent?: 'green' | 'red' | 'blue' | 'yellow';
}) {
  const accentBorder =
    accent === 'green'
      ? 'border-l-primary'
      : accent === 'red'
        ? 'border-l-destructive'
        : accent === 'blue'
          ? 'border-l-blue-500'
          : accent === 'yellow'
            ? 'border-l-warning'
            : 'border-l-border';

  return (
    <Card className={`border-l-4 ${accentBorder}`}>
      <CardContent className="p-4 space-y-1">
        <p className="text-xs text-muted-foreground font-medium uppercase tracking-wide">{title}</p>
        <p className="text-2xl font-bold tabular-nums text-foreground">{value}</p>
        {sub && <p className="text-xs text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  );
}

function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground w-8 text-right">{pct}%</span>
    </div>
  );
}

export function CsrdReportDashboard({
  report,
  orgId,
}: {
  report: CsrdReport;
  orgId: string;
}) {
  const t = useTranslations('csrdReport');
  const { summary, questionnaireStatusBreakdown, scope3ByCategory, vendors } = report;
  const [exporting, setExporting] = useState(false);

  const scope3Entries = Object.entries(scope3ByCategory).sort(([, a], [, b]) => b.tco2e - a.tco2e);

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      const baseUrl = env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
      const res = await fetch(
        `${baseUrl}/v1/csrd/report/export?year=${report.reportingYear}`,
        {
          headers: { 'X-Organization-Id': orgId },
          credentials: 'include',
        },
      );
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `csrd-report-${report.reportingYear}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      toast.error('Failed to export report');
    } finally {
      setExporting(false);
    }
  }, [orgId, report.reportingYear]);

  return (
    <div className="space-y-6">
      {/* Reporting year badge + export */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="text-sm text-muted-foreground">{t('reportingYear')}:</span>
        <Badge variant="outline">FY{report.reportingYear}</Badge>
        {summary.sanctionsHits > 0 && (
          <Badge variant="destructive">{t('sanctionsAlerts', { count: summary.sanctionsHits })}</Badge>
        )}
        <div className="ml-auto">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exporting...' : t('exportExcel')}
          </Button>
        </div>
      </div>

      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <KpiCard title={t('totalVendors')} value={summary.totalVendors} />
        <KpiCard
          title={t('esgCoverage')}
          value={`${summary.coverageRate}%`}
          sub={t('profiled', { count: summary.withEsgProfile })}
          accent={summary.coverageRate >= 80 ? 'green' : summary.coverageRate >= 50 ? 'yellow' : 'red'}
        />
        <KpiCard
          title={t('questionnaires')}
          value={summary.withQuestionnaire}
          sub={t('sentInProgress')}
          accent="blue"
        />
        <KpiCard
          title={t('submitted')}
          value={`${summary.submissionRate}%`}
          sub={t('completed', { count: summary.questionnaireSubmitted })}
          accent={summary.submissionRate >= 70 ? 'green' : 'yellow'}
        />
        <KpiCard
          title={t('scope3Tco2e')}
          value={summary.scope3TotalTco2e > 0 ? summary.scope3TotalTco2e.toLocaleString() : '—'}
          sub={t('reportedBySuppliers')}
        />
        <KpiCard
          title={t('sanctionsAlertsTitle')}
          value={summary.sanctionsHits}
          sub={t('cleared', { count: summary.sanctionsClear })}
          accent={summary.sanctionsHits > 0 ? 'red' : 'green'}
        />
      </div>

      {/* Two-column: Questionnaire status + Scope 3 breakdown */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Questionnaire status breakdown */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('questionnaireStatus')}</CardTitle>
          </CardHeader>
          <CardContent>
            {Object.entries(questionnaireStatusBreakdown).length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noQuestionnairesSent')}</p>
            ) : (
              <div className="space-y-2">
                {Object.entries(questionnaireStatusBreakdown)
                  .sort(([, a], [, b]) => b - a)
                  .map(([status, count]) => (
                    <div key={status} className="flex items-center justify-between gap-3">
                      <Badge variant={getStatusBadgeVariant(status)} className="capitalize">
                        {status.replace(/_/g, ' ')}
                      </Badge>
                      <div className="flex-1">
                        <ProgressBar value={count} max={summary.withQuestionnaire} />
                      </div>
                      <span className="text-sm tabular-nums font-medium w-6 text-right">{count}</span>
                    </div>
                  ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Scope 3 by category */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">
              {t('scope3ByCategory')}
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                (FY{report.reportingYear}, {t('supplierReported')})
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {scope3Entries.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t('noScope3Data')}</p>
            ) : (
              <div className="space-y-2">
                {scope3Entries.slice(0, 8).map(([cat, data]) => (
                  <div key={cat} className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground w-44 truncate">
                      {SCOPE3_CAT_KEYS[cat] ? t(SCOPE3_CAT_KEYS[cat]) : cat}
                    </span>
                    <div className="flex-1">
                      <ProgressBar value={data.tco2e} max={summary.scope3TotalTco2e || 1} />
                    </div>
                    <span className="text-xs tabular-nums text-right w-20">
                      {data.tco2e.toLocaleString(undefined, { maximumFractionDigits: 1 })} t
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Vendor table */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm">{t('vendorsWithEsg')}</CardTitle>
            <span className="text-xs text-muted-foreground">{t('vendorCount', { count: vendors.length })}</span>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/50">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('vendor')}</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('country')}</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('dueDiligence')}</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('sanctions')}</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('questionnaire')}</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('scope3T')}</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">{t('antiCorruption')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {vendors.map((v) => (
                  <tr key={v.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-2.5 font-medium">
                      <Link
                        href={`/${orgId}/vendors/${v.id}`}
                        className="hover:underline text-foreground"
                      >
                        {v.name}
                      </Link>
                      {v.isValueChainCapped && (
                        <Badge variant="secondary" className="ml-1.5 text-[10px] py-0">capped</Badge>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-muted-foreground">{v.country ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      {v.dueDiligenceStatus ? (
                        <Badge variant={getStatusBadgeVariant(v.dueDiligenceStatus)} className="capitalize">
                          {v.dueDiligenceStatus.replace(/_/g, ' ')}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      <SanctionsBadge status={v.sanctionsStatus} />
                    </td>
                    <td className="px-4 py-2.5">
                      {v.latestQuestionnaire ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <Badge variant={getStatusBadgeVariant(v.latestQuestionnaire.status)} className="capitalize">
                            {v.latestQuestionnaire.status.replace(/_/g, ' ')}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {Q_TYPE_KEYS[v.latestQuestionnaire.questionnaireType]
                              ? t(Q_TYPE_KEYS[v.latestQuestionnaire.questionnaireType])
                              : v.latestQuestionnaire.questionnaireType}
                          </span>
                          {v.latestQuestionnaire.totalQuestions > 0 && (
                            <span className="text-xs text-muted-foreground">
                              ({v.latestQuestionnaire.answeredQuestions}/
                              {v.latestQuestionnaire.totalQuestions})
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-muted-foreground">
                      {v.scope3TotalTco2e != null
                        ? v.scope3TotalTco2e.toLocaleString(undefined, { maximumFractionDigits: 1 })
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <BoolBadge value={v.hasAntiCorruptionPolicy} />
                    </td>
                  </tr>
                ))}
                {vendors.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-sm text-muted-foreground"
                    >
                      {t('noVendorsEsg')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Legal notice */}
      <p className="text-xs text-muted-foreground">
        {t('legalNotice')}
      </p>
    </div>
  );
}

// ─── Small status badge components ───────────────────────────────────────────

function SanctionsBadge({ status }: { status: string | null }) {
  const t = useTranslations('csrdReport');
  if (!status || status === 'not_screened') {
    return <span className="text-xs text-muted-foreground">{t('notScreened')}</span>;
  }
  const labelKeys: Record<string, string> = {
    clear: 'sanctionsClearLabel',
    potential_match: 'sanctionsPotentialMatch',
    confirmed_match: 'sanctionsConfirmedHit',
    screened_manual: 'sanctionsManualReview',
  };
  return (
    <Badge variant={getStatusBadgeVariant(status)}>
      {labelKeys[status] ? t(labelKeys[status]) : status}
    </Badge>
  );
}

function BoolBadge({ value }: { value: boolean | null }) {
  const t = useTranslations('common');
  if (value === null) return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <Badge variant={value ? 'success' : 'destructive'}>
      {value ? t('yes') : t('no')}
    </Badge>
  );
}
