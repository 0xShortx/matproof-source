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
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';

import { InformationDomainImportButton } from './information-domain-import-button';
import {
  InformationDomainFormSheet,
  type InformationDomainInitial,
} from './information-domain-form-sheet';

type DomainRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  _count: { assets: number };
  updatedAt: Date;
};

export function InformationDomainsClient({ domains }: { domains: DomainRow[] }) {
  const t = useTranslations('securityHub.informationDomains');
  const [search, setSearch] = useState('');
  const [sheetState, setSheetState] = useState<
    { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; initial: InformationDomainInitial }
  >({ mode: 'closed' });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q.length === 0) return domains;
    return domains.filter(
      (d) => d.code.toLowerCase().includes(q) || d.name.toLowerCase().includes(q),
    );
  }, [domains, search]);

  if (domains.length === 0) {
    return (
      <>
        <div className="flex justify-end gap-2">
          <InformationDomainImportButton />
          <Button onClick={() => setSheetState({ mode: 'create' })}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('addDomain')}
          </Button>
        </div>
        <InformationDomainFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) =>
            setSheetState(open ? { mode: 'create' } : { mode: 'closed' })
          }
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
        />
      </>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Input
            placeholder={t('searchPlaceholder')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-xs"
          />
          <div className="flex gap-2">
            <InformationDomainImportButton />
            <Button size="sm" onClick={() => setSheetState({ mode: 'create' })}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('addDomain')}
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: domains.length })}
        </p>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.code')}</TableHead>
              <TableHead>{t('columns.name')}</TableHead>
              <TableHead>{t('columns.description')}</TableHead>
              <TableHead className="text-center">{t('columns.assetCount')}</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="font-mono text-sm">{d.code}</TableCell>
                <TableCell className="font-medium">{d.name}</TableCell>
                <TableCell className="text-sm text-muted-foreground line-clamp-2">
                  {d.description ?? '—'}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline">{d._count.assets}</Badge>
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setSheetState({
                        mode: 'edit',
                        initial: {
                          id: d.id,
                          code: d.code,
                          name: d.name,
                          description: d.description,
                          assetCount: d._count.assets,
                        },
                      })
                    }
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        <InformationDomainFormSheet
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
