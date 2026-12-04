import { DataTableColumnHeader } from '@/components/data-table/data-table-column-header';
import { VendorStatus } from '@/components/vendor-status';
import { Avatar, AvatarFallback, AvatarImage } from '@matproof/ui/avatar';
import { Badge } from '@matproof/ui/badge';
import type { ColumnDef, Row } from '@tanstack/react-table';
import { Loader2, UserIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useVendorOnboardingStatus } from './vendor-onboarding-context';
import { VendorDeleteCell } from './VendorDeleteCell';
import type { VendorRow } from './VendorsTable';

function VendorCreatingStatus() {
  const t = useTranslations('vendors');
  return <span className="text-muted-foreground text-sm">{t('creating')}</span>;
}

function VendorAssessingStatus() {
  const t = useTranslations('vendors');
  return <span className="text-muted-foreground text-sm">{t('assessing')}</span>;
}

function VendorNameCell({ row, orgId }: { row: Row<VendorRow>; orgId: string }) {
  const vendorId = row.original.id;
  const onboardingStatus = useVendorOnboardingStatus();
  const status = onboardingStatus[vendorId];
  const isPending = row.original.isPending || status === 'pending' || status === 'processing';
  const isAssessing = row.original.isAssessing || status === 'assessing';
  const isResolved = row.original.status === 'assessed';

  if ((isPending || isAssessing) && !isResolved) {
    return (
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <span className="text-muted-foreground">{row.original.name}</span>
      </div>
    );
  }
  return <Link href={`/${orgId}/vendors/${row.original.id}`}>{row.original.name}</Link>;
}

function VendorStatusCell({ row }: { row: Row<VendorRow> }) {
  const vendorId = row.original.id;
  const onboardingStatus = useVendorOnboardingStatus();
  const status = onboardingStatus[vendorId];
  const isPending = row.original.isPending || status === 'pending' || status === 'processing';
  const isAssessing = row.original.isAssessing || status === 'assessing';
  const isResolved = row.original.status === 'assessed';

  if (isPending && !isResolved) {
    return (
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <VendorCreatingStatus />
      </div>
    );
  }
  if (isAssessing && !isResolved) {
    return (
      <div className="flex items-center gap-2">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        <VendorAssessingStatus />
      </div>
    );
  }
  return <VendorStatus status={row.original.status} />;
}

export const columns = (orgId: string, translations?: { vendorName: string; searchForVendorName: string; status: string; searchByStatus: string; category: string; searchByCategory: string; assignee: string; searchByAssignee: string; unknownUser: string; none: string; categoryCloud: string; categoryInfrastructure: string; categorySaas: string; categoryFinance: string; categoryMarketing: string; categorySales: string; categoryHr: string; categoryOther: string }): ColumnDef<VendorRow>[] => [
  {
    id: 'name',
    accessorKey: 'name',
    header: ({ column }) => {
      return <DataTableColumnHeader column={column} title={translations?.vendorName ?? 'Vendor Name'} />;
    },
    cell: ({ row }) => {
      return <VendorNameCell row={row} orgId={orgId} />;
    },
    meta: {
      label: translations?.vendorName ?? 'Vendor Name',
      placeholder: translations?.searchForVendorName ?? 'Search for vendor name...',
      variant: 'text',
    },
    size: 250,
    minSize: 200,
    maxSize: 300,
    enableColumnFilter: true,
  },
  {
    id: 'status',
    accessorKey: 'status',
    header: ({ column }) => {
      return <DataTableColumnHeader column={column} title={translations?.status ?? 'Status'} />;
    },
    cell: ({ row }) => {
      return <VendorStatusCell row={row} />;
    },
    meta: {
      label: translations?.status ?? 'Status',
      placeholder: translations?.searchByStatus ?? 'Search by status...',
      variant: 'select',
    },
  },
  {
    id: 'category',
    accessorKey: 'category',
    header: ({ column }) => {
      return <DataTableColumnHeader column={column} title={translations?.category ?? 'Category'} />;
    },
    cell: ({ row }) => {
      const categoryMap: Record<string, string> = {
        cloud: translations?.categoryCloud ?? 'Cloud',
        infrastructure: translations?.categoryInfrastructure ?? 'Infrastructure',
        software_as_a_service: translations?.categorySaas ?? 'SaaS',
        finance: translations?.categoryFinance ?? 'Finance',
        marketing: translations?.categoryMarketing ?? 'Marketing',
        sales: translations?.categorySales ?? 'Sales',
        hr: translations?.categoryHr ?? 'HR',
        other: translations?.categoryOther ?? 'Other',
      };

      return (
        <Badge variant="marketing" className="w-fit">
          {categoryMap[row.original.category] || row.original.category}
        </Badge>
      );
    },
    meta: {
      label: translations?.category ?? 'Category',
      placeholder: translations?.searchByCategory ?? 'Search by category...',
      variant: 'select',
    },
  },
  {
    id: 'assignee',
    accessorKey: 'assignee',
    header: ({ column }) => {
      return <DataTableColumnHeader column={column} title={translations?.assignee ?? 'Assignee'} />;
    },
    enableSorting: false,
    cell: ({ row }) => {
      // Handle null assignee
      if (!row.original.assignee) {
        return (
          <div className="flex items-center gap-2">
            <div className="bg-muted flex h-8 w-8 items-center justify-center rounded-full">
              <UserIcon className="text-muted-foreground h-4 w-4" />
            </div>
            <p className="text-muted-foreground text-sm font-medium">{translations?.none ?? 'None'}</p>
          </div>
        );
      }

      return (
        <div className="flex items-center gap-2">
          <Avatar className="h-8 w-8">
            <AvatarImage
              src={row.original.assignee.user?.image || undefined}
              alt={row.original.assignee.user?.name || row.original.assignee.user?.email || ''}
            />
            <AvatarFallback>
              {row.original.assignee.user?.name?.charAt(0) ||
                row.original.assignee.user?.email?.charAt(0).toUpperCase() ||
                '?'}
            </AvatarFallback>
          </Avatar>
          <p className="text-sm font-medium">
            {row.original.assignee.user?.name ||
              row.original.assignee.user?.email ||
              (translations?.unknownUser ?? 'Unknown User')}
          </p>
        </div>
      );
    },
    meta: {
      label: translations?.assignee ?? 'Assignee',
      placeholder: translations?.searchByAssignee ?? 'Search by assignee...',
      variant: 'select',
    },
  },
  {
    id: 'delete-vendor',
    cell: ({ row }) => {
      return <VendorDeleteCell vendor={row.original} />;
    },
    enableSorting: false,
    enableHiding: false,
  },
];
