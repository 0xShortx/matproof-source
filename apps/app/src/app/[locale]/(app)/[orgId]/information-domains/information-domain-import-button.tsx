'use client';

import { importInformationDomainsFromXlsxAction } from '@/actions/information-domains/import-domains-from-xlsx';
import { downloadInformationDomainTemplateAction } from '@/actions/imports/download-information-domain-template';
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

export function InformationDomainImportButton() {
  const t = useTranslations('securityHub.informationDomains.import');
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const templateAction = useAction(downloadInformationDomainTemplateAction, {
    onSuccess: ({ data }) => {
      if (data) downloadBase64File(data.fileName, data.fileData, data.mimeType);
    },
    onError: () => toast.error(t('templateError')),
  });

  const action = useAction(importInformationDomainsFromXlsxAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
      setResult({
        created: data.created,
        updated: data.updated,
        skipped: data.skipped,
        errors: data.errors,
      });
      if (data.errors.length === 0)
        toast.success(t('successToast', { created: data.created, updated: data.updated }));
      else
        toast.warning(
          t('partialSuccessToast', {
            created: data.created,
            updated: data.updated,
            errors: data.errors.length,
          }),
        );
    },
    onError: ({ error }) => toast.error(error?.serverError ?? t('errorToast')),
  });

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const base64 = dataUrl.split(',')[1] ?? '';
      action.execute({ fileName: file.name, fileData: base64 });
    };
    reader.readAsDataURL(file);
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
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('title')}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <div className="rounded-md border border-dashed border-border bg-muted/30 p-4 text-sm">
          <p className="font-medium">{t('formatHeading')}</p>
          <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
            <li>
              {t('formatRequired')}: <code className="font-mono">code</code>,{' '}
              <code className="font-mono">name</code>
            </li>
            <li>
              {t('formatOptional')}: <code className="font-mono">description</code>
            </li>
            <li>{t('idempotentHint')}</li>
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
              <ul className="mt-3 max-h-32 overflow-y-auto text-[11px] text-destructive">
                {result.errors.slice(0, 50).map((err, idx) => (
                  <li key={idx} className="font-mono">
                    {err.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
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
          <Button onClick={() => fileInputRef.current?.click()} disabled={action.isExecuting}>
            {action.isExecuting && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
            <Upload className="mr-1.5 h-3.5 w-3.5" />
            {result ? t('chooseAnother') : t('chooseFile')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
