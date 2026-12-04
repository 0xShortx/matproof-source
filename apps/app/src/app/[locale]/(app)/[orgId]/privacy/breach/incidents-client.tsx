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
  BreachIncidentFormSheet,
  type BreachIncidentInitial,
} from './incident-form-sheet';

type IncidentRow = BreachIncidentInitial & {
  id: string;
};

// Statuses that stop the Art. 33 authority-notification obligation.
const NO_AUTHORITY_STATUSES = new Set([
  'NO_NOTIFICATION_REQUIRED',
  'CLOSED',
]);

export function BreachIncidentsClient({
  incidents,
}: {
  incidents: IncidentRow[];
}) {
  const t = useTranslations('privacy.breach');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<
    | { mode: 'closed' }
    | { mode: 'create' }
    | { mode: 'edit'; initial: BreachIncidentInitial }
  >({ mode: 'closed' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return incidents.filter((i) => {
      if (q.length === 0) return true;
      return (
        i.title.toLowerCase().includes(q) ||
        (i.reference?.toLowerCase().includes(q) ?? false) ||
        (i.description?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [incidents, search]);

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
            {t('addIncident')}
          </Button>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: incidents.length })}
        </p>

        {incidents.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('columns.title')}</TableHead>
                <TableHead>{t('columns.type')}</TableHead>
                <TableHead>{t('columns.risk')}</TableHead>
                <TableHead>{t('columns.status')}</TableHead>
                <TableHead>{t('columns.discovered')}</TableHead>
                <TableHead>{t('columns.deadline')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((i) => {
                const authorityOverdue =
                  i.authorityNotificationRequired &&
                  !i.authorityNotifiedAt &&
                  !NO_AUTHORITY_STATUSES.has(i.status) &&
                  Date.now() > new Date(i.authorityDeadline).getTime();
                const dataSubjectsPending =
                  i.dataSubjectsNotificationRequired &&
                  !i.dataSubjectsNotifiedAt;
                return (
                  <TableRow
                    key={i.id}
                    className="cursor-pointer"
                    onClick={() =>
                      setSheetState({ mode: 'edit', initial: { ...i } })
                    }
                  >
                    <TableCell className="font-medium">
                      <div className="flex flex-col">
                        <span>{i.title}</span>
                        {i.reference ? (
                          <span className="text-xs text-muted-foreground">
                            {i.reference}
                          </span>
                        ) : null}
                        {dataSubjectsPending ? (
                          <span className="mt-1 text-[10px] font-medium text-amber-600 dark:text-amber-500">
                            {t('dataSubjectsPending')}
                          </span>
                        ) : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {t(`form.breachType.${i.breachType}`)}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(`form.riskLevel.${i.riskLevel}`)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">
                        {t(`form.status.${i.status}`)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {formatDate(i.discoveredAt)}
                    </TableCell>
                    <TableCell className="text-sm">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={
                            authorityOverdue
                              ? 'font-medium text-destructive'
                              : 'text-muted-foreground'
                          }
                        >
                          {formatDate(i.authorityDeadline)}
                        </span>
                        {authorityOverdue && (
                          <Badge variant="destructive" className="text-[10px]">
                            {t('authorityOverdue')}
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

        <BreachIncidentFormSheet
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
