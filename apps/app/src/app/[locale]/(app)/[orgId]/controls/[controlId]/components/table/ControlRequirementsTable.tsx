'use client';

import { flexRender, getCoreRowModel, useReactTable } from '@tanstack/react-table';

import { Table, TableBody, TableCell, TableRow } from '@matproof/ui/table';
import type { FrameworkEditorRequirement, Policy, Task } from '@db';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { useControlRequirementsTableColumns } from './ControlRequirementsTableColumns';
import { ControlRequirementsTableHeader } from './ControlRequirementsTableHeader';

// Define the type that matches what we receive from the hook
export type RequirementTableData = FrameworkEditorRequirement & {
  policy: Policy | null;
  task: Task | null;
};

interface DataTableProps {
  data: RequirementTableData[];
}

export function ControlRequirementsTable({ data }: DataTableProps) {
  const t = useTranslations('controls');
  const router = useRouter();
  const { orgId } = useParams<{ orgId: string }>();
  const columns = useControlRequirementsTableColumns();

  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const onRowClick = (requirement: RequirementTableData) => {
    switch (requirement.policy ? 'policy' : 'task') {
      case 'policy':
        if (requirement.policy?.id) {
          router.push(`/${orgId}/policies/${requirement.policy.id}`);
        }
        break;
      case 'task':
        if (requirement.task?.id) {
          router.push(`/${orgId}/tasks/${requirement.task.id}`);
        }
        break;
      default:
        break;
    }
  };

  return (
    <div className="relative w-full">
      <div className="overflow-auto">
        <Table>
          <ControlRequirementsTableHeader table={table} />
          <TableBody>
            {table.getRowModel().rows?.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow
                  key={row.id}
                  data-state={row.getIsSelected() && 'selected'}
                  className="hover:bg-muted/50 cursor-pointer"
                  onClick={() => onRowClick(row.original)}
                >
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id} className="p-4">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell
                  colSpan={columns.length}
                  className="h-24 text-center"
                >
                  {t('noRequirementsFound')}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
