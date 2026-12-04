'use client';

import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { StatusIndicator } from '@/components/status-indicator';
import { formatDate } from '@/lib/format';
import { Badge } from '@matproof/ui/badge';
import { Policy } from '@db';
import { type ColumnDef, type Row } from '@tanstack/react-table';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

import { usePolicyTailoringStatus } from './policy-tailoring-context';

export type PolicyTailoringStatus = 'queued' | 'pending' | 'processing' | 'completed';

export function getPolicyColumns(orgId: string): ColumnDef<Policy>[] {
  const t = useTranslations('policies');
  const tc = useTranslations('common');

  return [
    {
      id: 'name',
      accessorKey: 'name',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('policyName')} />,
      cell: ({ row }) => <PolicyNameCell row={row} orgId={orgId} />,
      meta: {
        label: t('policyName'),
        placeholder: t('searchForPolicy'),
        variant: 'text',
      },
      enableColumnFilter: true,
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: ({ column }) => <DataTableColumnHeader column={column} title={tc('status')} />,
      cell: ({ row }) => <PolicyStatusCell row={row} />,
      meta: {
        label: tc('status'),
        placeholder: t('searchStatus'),
        variant: 'select',
      },
    },
    {
      id: 'department',
      accessorKey: 'department',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('department')} />,
      cell: ({ row }) => {
        return (
          <Badge variant="marketing" className="w-fit uppercase">
            {row.original.department}
          </Badge>
        );
      },
      meta: {
        label: t('department'),
      },
      enableColumnFilter: true,
      enableSorting: true,
    },
    {
      id: 'updatedAt',
      accessorKey: 'updatedAt',
      header: ({ column }) => <DataTableColumnHeader column={column} title={t('lastUpdated')} />,
      cell: ({ row }) => {
        return <div className="text-muted-foreground">{formatDate(row.getValue('updatedAt'))}</div>;
      },
      meta: {
        label: t('lastUpdated'),
        placeholder: t('searchLastUpdated'),
        variant: 'date',
      },
    },
  ];
}

function PolicyNameCell({ row, orgId }: { row: Row<Policy>; orgId: string }) {
  const policyName = row.getValue('name') as string;
  const policyHref = `/${orgId}/policies/${row.original.id}`;
  const status = usePolicyTailoringStatus(row.original.id);
  const isTailoring =
    status === 'queued' || status === 'pending' || status === 'processing';

  if (isTailoring) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="size-3 animate-spin text-primary" />
        <span className="max-w-[31.25rem] truncate font-medium text-muted-foreground">
          {policyName}
        </span>
      </div>
    );
  }

  return (
    <Link
      href={policyHref}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className="group flex items-center gap-2"
    >
      <span className="max-w-[31.25rem] truncate font-medium group-hover:underline">
        {policyName}
      </span>
      <ExternalLink className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </Link>
  );
}

function PolicyStatusCell({ row }: { row: Row<Policy> }) {
  const status = usePolicyTailoringStatus(row.original.id);
  const isTailoring =
    status === 'queued' || status === 'pending' || status === 'processing';

  const t = useTranslations('policies');

  if (isTailoring) {
    const label =
      status === 'processing'
        ? t('tailoring')
        : status === 'queued'
          ? t('queued')
          : t('preparing');
    return (
      <div className="flex items-center gap-2 text-sm text-primary">
        <Loader2 className="h-4 w-4 animate-spin" />
        {label}
      </div>
    );
  }

  return <StatusIndicator status={row.original.status} />;
}
