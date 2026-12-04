'use client';
import { AssignedUser } from '@/components/assigned-user';
import { StatusIndicator } from '@/components/status-indicator';
import { Badge } from '@matproof/ui/badge';
import { Button } from '@matproof/ui/button';
import type { Departments, RiskStatus } from '@db';
import type { ColumnDef } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useParams } from 'next/navigation';

export type RiskRegisterType = {
  id: string;
  title: string;
  status: RiskStatus;
  department?: Departments;
  assigneeId: string;
  assignee: {
    user: {
      image: string;
      name: string;
    };
  };
};

export function useColumns(): ColumnDef<RiskRegisterType>[] {
  const { orgId } = useParams<{ orgId: string }>();
  const t = useTranslations('risks');
  const tc = useTranslations('common');

  return [
    {
      id: 'name',
      accessorKey: 'name',
      header: t('risk'),
      cell: ({ row }) => {
        const status = row.original.status;

        return (
          <div className="flex flex-col gap-1">
            <Button variant="link" className="justify-start p-0" asChild>
              <Link href={`/${orgId}/risk/${row.original.id}`}>
                <span className="truncate">{row.original.title}</span>
              </Link>
            </Button>
            <div className="md:hidden">
              <StatusIndicator status={status} />
            </div>
          </div>
        );
      },
    },
    {
      id: 'status',
      accessorKey: 'status',
      header: () => <span className="hidden md:table-cell">{tc('status')}</span>,
      cell: ({ row }) => {
        const status = row.original.status;

        return (
          <div className="hidden items-center gap-2 md:flex">
            <StatusIndicator status={status} />
          </div>
        );
      },
    },
    {
      id: 'department',
      accessorKey: 'department',
      header: () => <span className="hidden md:table-cell">{t('department')}</span>,
      cell: ({ row }) => {
        const department = row.original.department;

        if (!department) {
          return <span className="hidden md:table-cell">—</span>;
        }

        return (
          <span className="hidden md:table-cell">
            <Badge variant="marketing">{department.replace(/_/g, ' ').toUpperCase()}</Badge>
          </span>
        );
      },
    },
    {
      id: 'assigneeId',
      accessorKey: 'assigneeId',
      header: () => <span className="hidden md:table-cell">{t('assignee')}</span>,
      cell: ({ row }) => {
        return (
          <div className="hidden md:table-cell">
            <AssignedUser
              fullName={row.original.assignee?.user?.name}
              avatarUrl={row.original.assignee?.user?.image}
            />
          </div>
        );
      },
    },
  ];
}
