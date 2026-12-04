'use client';

import { useTranslations } from 'next-intl';

interface XbrlDataPoint {
  xbrlTag: string;
  esrsRef: string;
  label: string;
  value: string | number | boolean | null;
  unit?: string;
}

interface XbrlReport {
  status: string;
  taxonomyVersion: string;
  note: string;
  organization: { id: string; name: string };
  reportingPeriod: { startDate: string; endDate: string };
  dataPoints: XbrlDataPoint[];
  '@context': Record<string, string>;
}

interface XbrlViewerProps {
  xbrlData: XbrlReport | null;
}

export function XbrlViewer({ xbrlData }: XbrlViewerProps) {
  const t = useTranslations('csrdOwn');

  if (!xbrlData) {
    return (
      <div className="rounded-lg border p-8 text-center text-muted-foreground">
        {t('xbrl.noData')}
      </div>
    );
  }

  const handleDownload = () => {
    const json = JSON.stringify(xbrlData, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `XBRL-${xbrlData.organization.name.replace(/\s+/g, '_')}-${xbrlData.reportingPeriod.startDate.slice(0, 4)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Metadata */}
      <div className="rounded-lg border p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="text-sm text-muted-foreground">{t('xbrl.organization')}</div>
            <div className="font-medium">{xbrlData.organization.name}</div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">{t('xbrl.period')}</div>
            <div className="font-medium">
              {xbrlData.reportingPeriod.startDate} - {xbrlData.reportingPeriod.endDate}
            </div>
          </div>
          <div>
            <div className="text-sm text-muted-foreground">{t('xbrl.taxonomy')}</div>
            <div className="font-medium">{xbrlData.taxonomyVersion}</div>
          </div>
        </div>
        {xbrlData.note && (
          <div className="mt-3 rounded-md bg-amber-50 p-2 text-sm text-amber-800">
            {xbrlData.note}
          </div>
        )}
      </div>

      {/* Data Points Table */}
      <div className="rounded-lg border">
        <div className="flex items-center justify-between border-b p-4">
          <h3 className="font-medium">
            {t('xbrl.dataPoints')} ({xbrlData.dataPoints.length})
          </h3>
          <button
            onClick={handleDownload}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t('xbrl.downloadJson')}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/50">
                <th className="px-4 py-2 text-left font-medium">{t('xbrl.tag')}</th>
                <th className="px-4 py-2 text-left font-medium">{t('xbrl.label')}</th>
                <th className="px-4 py-2 text-right font-medium">{t('xbrl.value')}</th>
                <th className="px-4 py-2 text-left font-medium">{t('xbrl.esrsRef')}</th>
              </tr>
            </thead>
            <tbody>
              {xbrlData.dataPoints.map((dp, idx) => (
                <tr key={idx} className="border-b last:border-0">
                  <td className="px-4 py-2 font-mono text-xs">{dp.xbrlTag}</td>
                  <td className="px-4 py-2">{dp.label}</td>
                  <td className="px-4 py-2 text-right">
                    {typeof dp.value === 'boolean'
                      ? dp.value
                        ? 'Yes'
                        : 'No'
                      : dp.value != null
                        ? dp.value.toLocaleString()
                        : '-'}
                    {dp.unit && (
                      <span className="ml-1 text-muted-foreground">{dp.unit}</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-muted-foreground">{dp.esrsRef}</td>
                </tr>
              ))}
              {xbrlData.dataPoints.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                    {t('xbrl.noDataPoints')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
