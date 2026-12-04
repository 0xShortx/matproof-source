'use client';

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
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { RopaExportButton } from './export-button';
import { RopaRecordFormSheet, type RopaRecordInitial } from './record-form-sheet';

type RecordRow = RopaRecordInitial & {
  id: string;
  updatedAt: string;
  seededFromDpia: boolean;
};

export function RopaRecordsClient({ records }: { records: RecordRow[] }) {
  const t = useTranslations('privacy.ropa');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<
    { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; initial: RopaRecordInitial }
  >({ mode: 'closed' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (q.length === 0) return true;
      return (
        r.activityName.toLowerCase().includes(q) ||
        (r.purpose?.toLowerCase().includes(q) ?? false) ||
        (r.controllerName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [records, search]);

  const formatDate = (iso: string) => iso.slice(0, 10);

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
            <RopaExportButton />
            <Button size="sm" onClick={() => setSheetState({ mode: 'create' })}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('addRecord')}
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: records.length })}
        </p>

        {records.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.activity')}</TableHead>
                <TableHead>{t('columns.role')}</TableHead>
                <TableHead>{t('columns.legalBasis')}</TableHead>
                <TableHead>{t('columns.status')}</TableHead>
                <TableHead>{t('columns.updated')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow
                  key={r.id}
                  className="cursor-pointer"
                  onClick={() => {
                    const { id: _id, updatedAt: _u, seededFromDpia: _s, ...rest } = r;
                    setSheetState({ mode: 'edit', initial: { ...rest, id: r.id } });
                  }}
                >
                  <TableCell className="font-medium">
                    {r.activityName}
                    {r.seededFromDpia && (
                      <Badge variant="outline" className="ml-2 text-[10px]">
                        {t('seededBadge')}
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">{t(`form.role.${r.role}`)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {r.legalBasis ? t(`form.legalBasis.${r.legalBasis}`) : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{t(`form.status.${r.status}`)}</Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(r.updatedAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        <RopaRecordFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) => setSheetState(open ? { mode: 'create' } : { mode: 'closed' })}
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
        />
      </CardContent>
    </Card>
  );
}
