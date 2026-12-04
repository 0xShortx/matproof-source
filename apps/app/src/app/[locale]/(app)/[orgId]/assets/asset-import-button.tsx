'use client';

import { importAssetsFromXlsxAction } from '@/actions/assets/import-assets-from-xlsx';
import { downloadAssetTemplateAction } from '@/actions/imports/download-asset-template';
import { downloadBase64File } from '@/lib/imports/build-template';
import { Button } from '@matproof/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@matproof/ui/dialog';
import { Download, Loader2, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useRef, useState } from 'react';
import { toast } from 'sonner';

type Result = {
  created: number;
  updated: number;
  skipped: number;
  errors: Array<{ rowNumber: number; code?: string; message: string }>;
};

export function AssetImportButton() {
  const t = useTranslations('securityHub.assets.import');
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const templateAction = useAction(downloadAssetTemplateAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      downloadBase64File(data.fileName, data.fileData, data.mimeType);
    },
    onError: () => {
      toast.error(t('templateError'));
    },
  });

  const action = useAction(importAssetsFromXlsxAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      setResult({
        created: data.created,
        updated: data.updated,
        skipped: data.skipped,
        errors: data.errors,
      });
      if (data.errors.length === 0) {
        toast.success(
          t('successToast', { created: data.created, updated: data.updated }),
        );
      } else {
        toast.warning(
          t('partialSuccessToast', {
            created: data.created,
            updated: data.updated,
            errors: data.errors.length,
          }),
        );
      }
    },
    onError: ({ error }) => {
      toast.error(error?.serverError ?? t('errorToast'));
    },
  });

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // dataUrl looks like: "data:application/...;base64,<base64>"
      const base64 = dataUrl.split(',')[1] ?? '';
      action.execute({ fileName: file.name, fileData: base64 });
    };
    reader.readAsDataURL(file);

    // Reset input so re-selecting the same file still triggers onChange
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = (isOpen: boolean) => {
    setOpen(isOpen);
    if (!isOpen) setResult(null);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm">
          <Upload className="mr-1.5 h-3.5 w-3.5" />
          {t('button')}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="rounded-md border border-dashed border-border bg-muted/30 p-4 text-sm">
            <p className="font-medium">{t('formatHeading')}</p>
            <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
              <li>
                {t('formatRequired')}: <code className="font-mono">code</code>,{' '}
                <code className="font-mono">name</code>
              </li>
              <li>
                {t('formatOptional')}:{' '}
                <code className="font-mono">
                  description, type, informationDomain, confidentialityRating, integrityRating,
                  availabilityRating, *Justification
                </code>
              </li>
              <li>
                {t('formatRatings')}:{' '}
                <code className="font-mono">normal / hoch / sehr hoch</code>
              </li>
              <li>
                {t('formatType')}:{' '}
                <code className="font-mono">
                  BUSINESS_PROCESS / APPLICATION / IT_SYSTEM / INFORMATION / ROOM / PERSONNEL /
                  COMMUNICATION / OTHER
                </code>
                {' — '}
                {t('formatTypeGerman')}
              </li>
              <li>{t('formatIdempotent')}</li>
            </ul>
          </div>

          {result && (
            <div className="rounded-md border border-border p-3 text-sm">
              <p className="font-medium">{t('resultHeading')}</p>
              <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <p className="text-muted-foreground">{t('created')}</p>
                  <p className="text-lg font-semibold text-primary">{result.created}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('updated')}</p>
                  <p className="text-lg font-semibold text-foreground">{result.updated}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">{t('skipped')}</p>
                  <p className="text-lg font-semibold text-muted-foreground">{result.skipped}</p>
                </div>
              </div>
              {result.errors.length > 0 && (
                <div className="mt-3">
                  <p className="text-xs font-medium text-destructive">
                    {t('errorsHeading', { count: result.errors.length })}
                  </p>
                  <ul className="mt-1 max-h-40 overflow-y-auto text-[11px] text-destructive">
                    {result.errors.slice(0, 50).map((err, idx) => (
                      <li key={idx} className="font-mono">
                        {err.message}
                      </li>
                    ))}
                    {result.errors.length > 50 && (
                      <li className="font-mono">… +{result.errors.length - 50} more</li>
                    )}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          onChange={handleFileChosen}
          className="hidden"
        />

        <DialogFooter className="flex justify-between gap-2">
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => handleClose(false)} disabled={action.isExecuting}>
              {t('close')}
            </Button>
            <Button
              variant="outline"
              onClick={() => templateAction.execute({})}
              disabled={templateAction.isExecuting}
            >
              {templateAction.isExecuting ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-3.5 w-3.5" />
              )}
              {t('downloadTemplate')}
            </Button>
          </div>
          <Button
            onClick={() => fileInputRef.current?.click()}
            disabled={action.isExecuting}
          >
            {action.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {result ? t('chooseAnother') : t('chooseFile')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
