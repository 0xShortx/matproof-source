'use client';

import { buildAuditExportXlsxAction } from '@/actions/exports/build-audit-export-xlsx';
import { Button } from '@matproof/ui/button';
import { FileSpreadsheet, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { toast } from 'sonner';

export function XlsxExportButton() {
  const t = useTranslations('securityHub.exports.xlsx');

  const action = useAction(buildAuditExportXlsxAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      // Decode base64 → Blob → trigger download
      const binary = atob(data.fileData);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: data.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(
        t('successToast', {
          domains: data.counts.domains,
          assets: data.counts.assets,
          stride: data.counts.strideAnalyses,
        }),
      );
    },
    onError: () => {
      toast.error(t('errorToast'));
    },
  });

  return (
    <Button onClick={() => action.execute({})} disabled={action.isExecuting}>
      {action.isExecuting ? (
        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
      ) : (
        <FileSpreadsheet className="mr-1.5 h-4 w-4" />
      )}
      {t('button')}
    </Button>
  );
}
