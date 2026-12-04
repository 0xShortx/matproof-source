'use client';

import { DataTable } from '@/components/ui/data-table/DataTable';
import type { AccessGrant } from '@/hooks/use-access-requests';
import { useTranslations } from 'next-intl';
import { buildGrantColumns } from './grant-columns';

interface GrantDataTableProps {
  data: AccessGrant[];
  isLoading?: boolean;
  onRevoke: (row: AccessGrant) => void;
  onResendAccess: (row: AccessGrant) => void;
}

export function GrantDataTable({
  data,
  isLoading,
  onRevoke,
  onResendAccess,
}: GrantDataTableProps) {
  const t = useTranslations('trust');
  const tc = useTranslations('common');
  const columns = buildGrantColumns({ onRevoke, onResendAccess, t, tc });

  return (
    <DataTable
      data={data}
      columns={columns}
      isLoading={isLoading}
      emptyMessage={t('noAccessGrantsYet')}
    />
  );
}
