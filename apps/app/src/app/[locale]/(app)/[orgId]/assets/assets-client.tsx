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
import { Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';

import { AssetFormSheet, type AssetFormInitialValues } from './asset-form-sheet';
import { AssetImportButton } from './asset-import-button';

type SchutzbedarfLevel = 'normal' | 'hoch' | 'sehr_hoch';
type SchutzbedarfDerivation = 'maximum' | 'verteilung' | 'kumulation' | 'keine';

type AssetRow = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  type: string;
  parentId: string | null;
  informationDomainId: string | null;
  confidentialityRating: SchutzbedarfLevel;
  integrityRating: SchutzbedarfLevel;
  availabilityRating: SchutzbedarfLevel;
  confidentialityJustification: string | null;
  integrityJustification: string | null;
  availabilityJustification: string | null;
  confidentialityDerivation: SchutzbedarfDerivation;
  integrityDerivation: SchutzbedarfDerivation;
  availabilityDerivation: SchutzbedarfDerivation;
  isCriticalOrImportantFunction: boolean;
  recoveryTimeObjectiveMinutes: number | null;
  recoveryPointObjectiveMinutes: number | null;
  cifJustification: string | null;
  informationDomain: { code: string; name: string } | null;
  updatedAt: Date;
};

type InformationDomainOption = {
  id: string;
  code: string;
  name: string;
};

const RATING_BADGE: Record<SchutzbedarfLevel, string> = {
  normal: 'bg-muted text-muted-foreground border-border',
  hoch: 'bg-warning/10 text-warning-foreground border-warning/30',
  sehr_hoch: 'bg-destructive/10 text-destructive border-destructive/30',
};

export function AssetsClient({
  assets,
  informationDomains,
}: {
  assets: AssetRow[];
  informationDomains: InformationDomainOption[];
}) {
  const t = useTranslations('securityHub.assets');
  const tType = useTranslations('securityHub.assets.types');
  const tRating = useTranslations('securityHub.assets.ratings');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<Set<string>>(new Set());
  const [cifOnly, setCifOnly] = useState(false);
  const [sheetState, setSheetState] = useState<
    { mode: 'closed' } | { mode: 'create' } | { mode: 'edit'; initial: AssetFormInitialValues }
  >({ mode: 'closed' });

  const params = useParams<{ orgId: string }>();
  const orgId = params?.orgId ?? '';
  const types = useMemo(() => Array.from(new Set(assets.map((a) => a.type))).sort(), [assets]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (typeFilter.size > 0 && !typeFilter.has(a.type)) return false;
      if (cifOnly && !a.isCriticalOrImportantFunction) return false;
      if (q.length === 0) return true;
      return (
        a.code.toLowerCase().includes(q) ||
        a.name.toLowerCase().includes(q) ||
        (a.informationDomain?.code.toLowerCase().includes(q) ?? false)
      );
    });
  }, [assets, search, typeFilter, cifOnly]);

  const cifCount = useMemo(() => assets.filter((a) => a.isCriticalOrImportantFunction).length, [assets]);

  const toggleType = (type: string) => {
    setTypeFilter((prev) => {
      const next = new Set(prev);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });
  };

  if (assets.length === 0) {
    return (
      <>
        <div className="flex justify-end gap-2">
          <AssetImportButton />
          <Button onClick={() => setSheetState({ mode: 'create' })}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t('addAsset')}
          </Button>
        </div>
        <AssetFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) => setSheetState(open ? { mode: 'create' } : { mode: 'closed' })}
          informationDomains={informationDomains}
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
        />
      </>
    );
  }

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
            {types.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => toggleType(type)}
                className={`rounded-full border px-3 py-1 text-xs transition-colors ${
                  typeFilter.has(type)
                    ? 'border-foreground bg-foreground text-background'
                    : 'border-border bg-background text-muted-foreground hover:bg-muted'
                }`}
              >
                {tType(type)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCifOnly((p) => !p)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                cifOnly
                  ? 'border-destructive bg-destructive text-destructive-foreground'
                  : 'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20'
              }`}
              title={t('cifFilterTooltip')}
            >
              CIF · {cifCount}
            </button>
            <AssetImportButton />
            <Button size="sm" onClick={() => setSheetState({ mode: 'create' })}>
              <Plus className="mr-1.5 h-4 w-4" />
              {t('addAsset')}
            </Button>
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          {t('resultCount', { shown: filtered.length, total: assets.length })}
        </p>

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('columns.code')}</TableHead>
              <TableHead>{t('columns.name')}</TableHead>
              <TableHead>{t('columns.type')}</TableHead>
              <TableHead>{t('columns.domain')}</TableHead>
              <TableHead className="text-center">V</TableHead>
              <TableHead className="text-center">I</TableHead>
              <TableHead className="text-center">A</TableHead>
              <TableHead className="text-center" title={t('cifColumnTooltip')}>CIF</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((asset) => (
              <TableRow key={asset.id} className="group">
                <TableCell className="font-mono text-sm">
                  <Link
                    href={`/${orgId}/assets/${asset.id}`}
                    className="hover:underline"
                  >
                    {asset.code}
                  </Link>
                </TableCell>
                <TableCell className="font-medium">
                  <Link
                    href={`/${orgId}/assets/${asset.id}`}
                    className="hover:underline"
                  >
                    {asset.name}
                  </Link>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{tType(asset.type)}</TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {asset.informationDomain
                    ? `${asset.informationDomain.code} · ${asset.informationDomain.name}`
                    : '—'}
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline" className={RATING_BADGE[asset.confidentialityRating]}>
                    {tRating(asset.confidentialityRating)}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline" className={RATING_BADGE[asset.integrityRating]}>
                    {tRating(asset.integrityRating)}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">
                  <Badge variant="outline" className={RATING_BADGE[asset.availabilityRating]}>
                    {tRating(asset.availabilityRating)}
                  </Badge>
                </TableCell>
                <TableCell className="text-center">
                  {asset.isCriticalOrImportantFunction ? (
                    <Badge
                      variant="outline"
                      className="bg-destructive/10 text-destructive border-destructive/30 font-semibold"
                      title={t('cifBadgeTooltip')}
                    >
                      CIF
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setSheetState({
                        mode: 'edit',
                        initial: {
                          id: asset.id,
                          code: asset.code,
                          name: asset.name,
                          description: asset.description,
                          type: asset.type,
                          parentId: asset.parentId,
                          informationDomainId: asset.informationDomainId,
                          confidentialityRating: asset.confidentialityRating,
                          integrityRating: asset.integrityRating,
                          availabilityRating: asset.availabilityRating,
                          confidentialityJustification: asset.confidentialityJustification,
                          integrityJustification: asset.integrityJustification,
                          availabilityJustification: asset.availabilityJustification,
                          confidentialityDerivation: asset.confidentialityDerivation,
                          integrityDerivation: asset.integrityDerivation,
                          availabilityDerivation: asset.availabilityDerivation,
                          isCriticalOrImportantFunction: asset.isCriticalOrImportantFunction,
                          recoveryTimeObjectiveMinutes: asset.recoveryTimeObjectiveMinutes,
                          recoveryPointObjectiveMinutes: asset.recoveryPointObjectiveMinutes,
                          cifJustification: asset.cifJustification,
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

        <AssetFormSheet
          isOpen={sheetState.mode !== 'closed'}
          onOpenChange={(open) => setSheetState(open ? { mode: 'create' } : { mode: 'closed' })}
          informationDomains={informationDomains}
          initial={sheetState.mode === 'edit' ? sheetState.initial : null}
        />
      </CardContent>
    </Card>
  );
}
