'use client';

import { Badge } from '@matproof/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import type { RegisterVendor } from '../data/queries';

const CRITICALITY_VARIANT: Record<string, 'destructive' | 'default' | 'secondary'> = {
  critical: 'destructive',
  important: 'default',
  standard: 'secondary',
};

const EXIT_STRATEGY_VARIANT: Record<string, 'destructive' | 'default' | 'secondary' | 'outline'> = {
  not_started: 'destructive',
  in_progress: 'default',
  documented: 'secondary',
  tested: 'outline',
};

function formatDate(date: Date | null): string {
  if (!date) return '-';
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatEnum(value: string): string {
  return value
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function RegisterTable({
  vendors,
  orgId,
}: {
  vendors: RegisterVendor[];
  orgId: string;
}) {
  const router = useRouter();
  const t = useTranslations('vendors');
  const tc = useTranslations('common');

  return (
    <div className="rounded-md border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc('name')}</TableHead>
            <TableHead>{t('criticality')}</TableHead>
            <TableHead>{t('providerCountry')}</TableHead>
            <TableHead>{t('leiCode')}</TableHead>
            <TableHead>{t('registerServices')}</TableHead>
            <TableHead>{t('contractStartDate')}</TableHead>
            <TableHead>{t('contractEndDate')}</TableHead>
            <TableHead>{t('dataProcessingCountry')}</TableHead>
            <TableHead>{t('subOutsourcing')}</TableHead>
            <TableHead>{t('registerExitStrategy')}</TableHead>
            <TableHead>{t('auditRights')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {vendors.length === 0 ? (
            <TableRow>
              <TableCell colSpan={11} className="text-center text-muted-foreground py-8">
                {t('noVendorsInRegister')}
              </TableCell>
            </TableRow>
          ) : (
            vendors.map((vendor) => (
              <TableRow
                key={vendor.id}
                className="cursor-pointer"
                onClick={() => router.push(`/${orgId}/vendors/${vendor.id}`)}
              >
                <TableCell className="font-medium">{vendor.name}</TableCell>
                <TableCell>
                  <Badge variant={CRITICALITY_VARIANT[vendor.criticality] ?? 'secondary'}>
                    {formatEnum(vendor.criticality)}
                  </Badge>
                </TableCell>
                <TableCell>{vendor.providerCountry ?? '-'}</TableCell>
                <TableCell className="font-mono text-xs">{vendor.leiCode ?? '-'}</TableCell>
                <TableCell className="max-w-[200px] truncate">
                  {vendor.servicesProvided ?? '-'}
                </TableCell>
                <TableCell>{formatDate(vendor.contractStartDate)}</TableCell>
                <TableCell>{formatDate(vendor.contractEndDate)}</TableCell>
                <TableCell>{vendor.dataProcessingCountry ?? '-'}</TableCell>
                <TableCell>{vendor.hasSubOutsourcing ? tc('yes') : tc('no')}</TableCell>
                <TableCell>
                  <Badge variant={EXIT_STRATEGY_VARIANT[vendor.exitStrategyStatus] ?? 'secondary'}>
                    {formatEnum(vendor.exitStrategyStatus)}
                  </Badge>
                </TableCell>
                <TableCell>{vendor.hasAuditRights ? tc('yes') : tc('no')}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
