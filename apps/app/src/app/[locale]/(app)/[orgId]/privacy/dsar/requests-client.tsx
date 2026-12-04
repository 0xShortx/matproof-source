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

import {
  DsarRequestFormSheet,
  type DsarRequestInitial,
} from './request-form-sheet';

type RequestRow = DsarRequestInitial & {
  id: string;
  fulfilledAt: string | null;
};

// Statuses that stop the Art. 12(3) clock — no longer "overdue".
const CLOSED_STATUSES = new Set([
  'FULFILLED',
  'PARTIALLY_FULFILLED',
  'REFUSED',
  'WITHDRAWN',
]);

export function DsarRequestsClient({ requests }: { requests: RequestRow[] }) {
  const t = useTranslations('privacy.dsar');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<
    | { mode: 'closed' }
    | { mode: 'create' }
    | { mode: 'edit'; initial: DsarRequestInitial }
  >({ mode: 'closed' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      if (q.length === 0) return true;
      return (
        (r.requesterName?.toLowerCase().includes(q) ?? false) ||
        (r.requesterEmail?.toLowerCase().includes(q) ?? false) ||
        (r.requesterDetails?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [requests, search]);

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
          <Button size="sm" onClick={() => setSheetState({ mode: 'create' })}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('addRequest')}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: requests.length })}
        </p>

        {requests.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.type')}</TableHead>
                <TableHead>{t('columns.requester')}</TableHead>
                <TableHead>{t('columns.status')}</TableHead>
                <TableHead>{t('columns.received')}</TableHead>
                <TableHead>{t('columns.due')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => {
                const effectiveDue = r.extendedUntil ?? r.dueAt;
                const isClosed = CLOSED_STATUSES.has(r.status);
                const isOverdue =
                  !isClosed && Date.now() > new Date(effectiveDue).getTime();
                return (
                  <TableRow
                    key={r.id}
                    className="cursor-pointer"
                    onClick={() => {
                      const { fulfilledAt: _f, ...rest } = r;
                      setSheetState({ mode: 'edit', initial: { ...rest } });
                    }}
                  >
                    <TableCell className="font-medium">
                      {t(`form.requestType.${r.requestType}`)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.requesterName || r.requesterEmail || '—'}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(`form.status.${r.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(r.receivedAt)}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            isOverdue
                              ? 'font-medium text-destructive'
                              : 'text-muted-foreground'
                          }
                        >
                          {formatDate(effectiveDue)}
                        </span>
                        {isOverdue && (
                          <Badge variant="destructive" className="text-[10px]">
                            {t('overdue')}
                          </Badge>
                        )}
                        {r.extended && (
                          <Badge variant="outline" className="text-[10px]">
                            {t('extendedBadge')}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        <DsarRequestFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) =>
            setSheetState(open ? { mode: 'create' } : { mode: 'closed' })
          }
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
        />
      </CardContent>
    </Card>
  );
}
