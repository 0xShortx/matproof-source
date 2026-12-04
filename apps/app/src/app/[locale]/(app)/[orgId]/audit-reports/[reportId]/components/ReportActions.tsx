'use client';

import { generateAuditReportAction } from '@/actions/audit-reports/generate-audit-report-action';
import { UpgradeGate } from '@/components/upgrade-gate';
import { Button } from '@matproof/ui';
import { useAction } from 'next-safe-action/hooks';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useState } from 'react';
import { toast } from 'sonner';

interface ReportActionsProps {
  reportId: string;
  reportStatus: string;
}

export function ReportActions({ reportId, reportStatus }: ReportActionsProps) {
  const t = useTranslations('auditReports');
  const router = useRouter();
  const [exporting, setExporting] = useState(false);

  const generateReport = useAction(generateAuditReportAction, {
    onSuccess: () => {
      toast.success(t('reportSectionsGenerated'));
      router.refresh();
    },
    onError: (error) => {
      toast.error(error.error?.serverError || t('failedToGenerateReport'));
    },
  });

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3333';
      const res = await fetch(`${apiUrl}/v1/audit-reports/${reportId}/export-pdf`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Export failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-report-${reportId}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(t('pdfExported'));
    } catch {
      toast.error(t('failedToExportPdf'));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      {reportStatus === 'draft' && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => generateReport.execute({ reportId })}
          disabled={generateReport.status === 'executing'}
        >
          {generateReport.status === 'executing' ? t('generating') : t('autoGenerate')}
        </Button>
      )}
      <UpgradeGate reason="Exporting audit reports requires an active subscription.">
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportPDF}
          disabled={exporting}
        >
          {exporting ? t('exporting') : t('exportPdf')}
        </Button>
      </UpgradeGate>
    </div>
  );
}
