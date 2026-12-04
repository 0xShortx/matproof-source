'use client';

import type { AccessGrant } from '@/hooks/use-access-requests';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import type { ColumnDef } from '@tanstack/react-table';
import { Mail } from 'lucide-react';
import type { useTranslations } from 'next-intl';

export type GrantTableRow = AccessGrant;

interface GrantColumnHandlers {
  onRevoke: (row: AccessGrant) => void;
  onResendAccess: (row: AccessGrant) => void;
  t: ReturnType<typeof useTranslations>;
  tc: ReturnType<typeof useTranslations>;
}

export function buildGrantColumns({
  onRevoke,
  onResendAccess,
  t,
  tc,
}: GrantColumnHandlers): ColumnDef<GrantTableRow>[] {
  return [
    {
      id: 'date',
      accessorKey: 'createdAt',
      header: t('date'),
      cell: ({ row }) => {
        return (
          <span className="text-muted-foreground whitespace-nowrap text-xs">
            {new Date(row.original.createdAt).toLocaleDateString()}
          </span>
        );
      },
    },
    {
      id: 'identity',
      accessorKey: 'subjectEmail',
      header: t('identity'),
      cell: ({ row }) => {
        return <span className="font-medium text-sm">{row.original.subjectEmail}</span>;
      },
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: tc('status'),
      cell: ({ row }) => {
        const status = row.original.status;
        return (
          <Badge
            variant={
              status === 'active'
                ? 'default'
                : status === 'revoked'
                  ? 'destructive'
                  : 'secondary'
            }
            className="capitalize"
          >
            {status}
          </Badge>
        );
      },
    },
    {
      id: 'expires',
      accessorKey: 'expiresAt',
      header: t('expires'),
      cell: ({ row }) => {
        return (
          <span className="text-sm">
            {new Date(row.original.expiresAt).toLocaleDateString()}
          </span>
        );
      },
    },
    {
      id: 'revokedAt',
      accessorKey: 'revokedAt',
      header: t('revoked'),
      cell: ({ row }) => {
        if (!row.original.revokedAt) {
          return <span className="text-muted-foreground text-sm">—</span>;
        }
        return (
          <span className="text-sm">
            {new Date(row.original.revokedAt).toLocaleDateString()}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: tc('actions'),
      cell: ({ row }) => {
        const grant = row.original;
        const isExpired = new Date(grant.expiresAt) < new Date();

        if (grant.status === 'active') {
          return (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => onResendAccess(grant)}
                className="h-8 px-2"
                disabled={isExpired}
                title={isExpired ? t('grantHasExpired') : undefined}
              >
                {t('resendAccess')}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => onRevoke(grant)}
                className="h-8 px-2"
              >
                {t('revoke')}
              </Button>
            </div>
          );
        }

        return null;
      },
    },
  ];
}