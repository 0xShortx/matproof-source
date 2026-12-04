'use client';

import { exportRoiXlsxAction } from '@/actions/ict-third-parties/export-roi-xlsx';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import { Card, CardContent } from '@matproof/ui/card';
import { Input } from '@matproof/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui/table';
import { Download, Loader2, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useAction } from 'next-safe-action/hooks';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import {
  IctArrangementFormSheet,
  type IctArrangementInitial,
} from './arrangement-form-sheet';
import { RoiImportButton } from './roi-import-button';

type ArrangementRow = IctArrangementInitial & {
  id: string;
  vendor: { id: string; name: string; category: string };
};

type VendorOption = { id: string; name: string; category: string };

export function IctArrangementsClient({
  arrangements,
  vendors,
}: {
  arrangements: ArrangementRow[];
  vendors: VendorOption[];
}) {
  const t = useTranslations('securityHub.ictThirdParties');
  const [search, setSearch] = useState('');
  const [cifOnly, setCifOnly] = useState(false);
  const [sheetState, setSheetState] = useState<
    { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; initial: IctArrangementInitial }
  >({ mode: 'closed' });

  const exportAction = useAction(exportRoiXlsxAction, {
    onSuccess: ({ data }) => {
      if (!data) return;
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
        t('exportSuccess', {
          arrangements: data.counts.arrangements,
          cif: data.counts.cifSupporting,
        }),
      );
    },
    onError: () => {
      toast.error(t('exportError'));
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return arrangements.filter((a) => {
      if (cifOnly && !a.supportsCif) return false;
      if (q.length === 0) return true;
      return (
        a.referenceNumber.toLowerCase().includes(q) ||
        a.vendor.name.toLowerCase().includes(q) ||
        (a.ictServiceType?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [arrangements, search, cifOnly]);

  const cifCount = useMemo(
    () => arrangements.filter((a) => a.supportsCif).length,
    [arrangements],
  );

  return (
    <Card>
      <CardContent className="pt-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-xs"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setCifOnly((p) => !p)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                cifOnly
                  ? 'border-destructive bg-destructive text-destructive-foreground'
                  : 'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20'
              }`}
            >
              CIF · {cifCount}
            </button>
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
            <RoiImportButton />
            <Button size="sm" onClick={() => setSheetState({ mode: 'create' })}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('addArrangement')}
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: arrangements.length })}
        </p>

        {arrangements.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.reference')}</TableHead>
                <TableHead>{t('columns.provider')}</TableHead>
                <TableHead>{t('columns.service')}</TableHead>
                <TableHead className="text-center">{t('columns.cif')}</TableHead>
                <TableHead>{t('columns.substitutability')}</TableHead>
                <TableHead className="text-center">{t('columns.exitStrategy')}</TableHead>
                <TableHead className="w-12"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((a) => (
                <TableRow key={a.id} className={a.isDiscontinued ? 'opacity-60' : undefined}>
                  <TableCell className="font-mono text-sm">{a.referenceNumber}</TableCell>
                  <TableCell className="font-medium">{a.vendor.name}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {a.ictServiceType ?? '—'}
                  </TableCell>
                  <TableCell className="text-center">
                    {a.supportsCif ? (
                      <Badge
                        variant="outline"
                        className="bg-destructive/10 text-destructive border-destructive/30 font-semibold"
                      >
                        CIF
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {a.substitutability ? t(`substitutability.${a.substitutability}`) : '—'}
                  </TableCell>
                  <TableCell className="text-center">
                    {a.hasExitStrategy ? '✓' : '—'}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const { vendor: _vendor, ...rest } = a;
                        setSheetState({
                          mode: 'edit',
                          initial: rest,
                        });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <IctArrangementFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) =>
            setSheetState(open ? { mode: 'create' } : { mode: 'closed' })
          }
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
          vendors={vendors}
        />
      </CardContent>
    </Card>
  );
}
