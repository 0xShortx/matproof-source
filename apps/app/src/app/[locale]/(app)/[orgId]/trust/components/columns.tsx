'use client';

import type {
  AccessRequest,
  useApproveAccessRequest,
  useDenyAccessRequest,
} from '@/hooks/use-access-requests';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import type { ColumnDef } from '@tanstack/react-table';
import type { useTranslations } from 'next-intl';

type ApproveHook = ReturnType<typeof useApproveAccessRequest>;
type DenyHook = ReturnType<typeof useDenyAccessRequest>;

export function columns({
  approve,
  deny,
  t,
  tc,
}: {
  approve: ApproveHook;
  deny: DenyHook;
  t: ReturnType<typeof useTranslations>;
  tc: ReturnType<typeof useTranslations>;
}): ColumnDef<AccessRequest>[] {
  return [
    {
      accessorKey: 'name',
      header: tc('name'),
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium">{row.original.name}</span>
          <span className="text-muted-foreground text-xs">{row.original.email}</span>
        </div>
      ),
    },
    {
      accessorKey: 'company',
      header: t('company'),
      cell: ({ getValue }) => (getValue() as string | null) ?? '-',
    },
    {
      accessorKey: 'status',
      header: tc('status'),
      cell: ({ row }) => {
        const status = row.original.status;
        const variant =
          status === 'approved' ? 'secondary' : status === 'denied' ? 'destructive' : 'default';
        return <Badge variant={variant}>{status.replace('_', ' ')}</Badge>;
      },
    },
    {
      accessorKey: 'createdAt',
      header: t('date'),
      cell: ({ getValue }) => new Date(getValue() as string).toLocaleDateString(),
    },
    {
      id: 'actions',
      header: tc('actions'),
      cell: ({ row }) => {
        if (row.original.status === 'under_review') {
          return (
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={() =>
                  approve.mutate({
                    requestId: row.original.id,
                    durationDays: row.original.requestedDurationDays ?? 30,
                  })
                }
              >
                {t('approve')}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  const reason = window.prompt(t('reasonForDenial'));
                  if (reason) deny.mutate({ requestId: row.original.id, reason });
                }}
              >
                {t('deny')}
              </Button>
            </div>
          );
        }

        if (row.original.status === 'approved' && row.original.grant) {
          return (
            <span className="text-xs text-muted-foreground">
              {t('expires')}: {new Date(row.original.grant.expiresAt).toLocaleDateString()}
            </span>
          );
        }

        return null;
      },
    },
  ];
}
