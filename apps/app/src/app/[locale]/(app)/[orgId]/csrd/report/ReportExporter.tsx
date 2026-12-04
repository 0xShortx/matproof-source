'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

interface ReportExporterProps {
  orgId: string;
}

const YEARS = [2025, 2024, 2026, 2027, 2028, 2029, 2030];

export function ReportExporter({ orgId }: ReportExporterProps) {
  const t = useTranslations('csrdOwn');
  const [year, setYear] = useState(2025);
  const [format, setFormat] = useState<'pdf' | 'excel'>('pdf');
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = async () => {
    setGenerating(true);
    setError(null);

    try {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL || ''}/v1/csrd/own/export-report`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Organization-Id': orgId,
          },
          credentials: 'include',
          body: JSON.stringify({
            reportingYear: year,
            format,
          }),
        },
      );

      if (!res.ok) {
        setError(t('report.generateFailed'));
        return;
      }

      // Download the file
      const blob = await res.blob();
      const contentDisposition = res.headers.get('Content-Disposition');
      let filename = `CSRD-Report-${year}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="(.+)"/);
        if (match) filename = match[1];
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError(t('report.generateFailed'));
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div className="rounded-lg border p-6 space-y-5">
        {/* Year selector */}
        <div>
          <label className="mb-1 block text-sm font-medium">
            {t('report.reportingYear')}
          </label>
          <select
            value={year}
            onChange={(e) => setYear(parseInt(e.target.value, 10))}
            className="w-full rounded-md border bg-background px-3 py-2 text-sm"
          >
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        {/* Format toggle */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            {t('report.format')}
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setFormat('pdf')}
              className={`flex-1 rounded-md border px-4 py-3 text-sm font-medium transition-colors ${
                format === 'pdf'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'hover:bg-muted/50'
              }`}
            >
              <div className="text-lg">PDF</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {t('report.pdfDescription')}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setFormat('excel')}
              className={`flex-1 rounded-md border px-4 py-3 text-sm font-medium transition-colors ${
                format === 'excel'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'hover:bg-muted/50'
              }`}
            >
              <div className="text-lg">Excel</div>
              <div className="mt-1 text-xs text-muted-foreground">
                {t('report.excelDescription')}
              </div>
            </button>
          </div>
        </div>

        {/* Generate button */}
        <button
          onClick={handleGenerate}
          disabled={generating}
          className="w-full rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {generating ? t('report.generating') : t('report.generate')}
        </button>

        {error && (
          <div className="text-center text-sm text-red-600">{error}</div>
        )}
      </div>

      {/* Info box */}
      <div className="rounded-lg bg-muted/50 p-4 text-sm text-muted-foreground">
        <p className="font-medium">{t('report.includesTitle')}</p>
        <ul className="mt-2 list-inside list-disc space-y-1">
          <li>{t('report.includesDisclosures')}</li>
          <li>{t('report.includesGovernance')}</li>
          <li>{t('report.includesGhg')}</li>
          <li>{t('report.includesScope3')}</li>
        </ul>
      </div>
    </div>
  );
}
