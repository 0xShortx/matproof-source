'use client';

import { exportRopaArt30Action } from '@/actions/ropa/export-art30-xlsx';
import { downloadBase64File } from '@/lib/imports/build-template';
import { Button } from '@matproof/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { toast } from 'sonner';

export function RopaExportButton() {
  const t = useTranslations('privacy.ropa');

  const exportAction = useAction(exportRopaArt30Action, {
    onSuccess: ({ data }) => {
      if (!data) return;
      downloadBase64File(data.fileName, data.fileData, data.mimeType);
      toast.success(
        t('exportSuccess', {
          controller: data.counts.controller,
          processor: data.counts.processor,
        }),
      );
    },
    onError: () => toast.error(t('exportError')),
  });

  return (
    <Button
      size="sm"
      variant="outline"
      onClick={() => exportAction.execute({})}
      disabled={exportAction.isExecuting}
    >
      {exportAction.isExecuting ? (
        <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
      ) : (
        <Download className="mr-1.5 h-4 w-4" />
      )}
      {t('exportButton')}
    </Button>
  );
}
