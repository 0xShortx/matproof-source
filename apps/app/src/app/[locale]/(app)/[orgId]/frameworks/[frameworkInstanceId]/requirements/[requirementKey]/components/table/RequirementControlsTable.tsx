'use client';

import { DataTable } from '@/components/data-table/data-table';
import { useDataTable } from '@/hooks/use-data-table';
import { Input } from '@matproof/ui/input';
import type { Control, Policy, Task } from '@db';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  RequirementControlsTableColumns,
  type OrganizationControlType,
} from './RequirementControlsTableColumns';

interface RequirementControlsTableProps {
  controls: (Control & { policies: Policy[] })[];
  tasks: (Task & { controls: Control[] })[];
  isCustomFramework: boolean;
  frameworkInstanceId: string;
  requirementKey: string;
}

export function RequirementControlsTable({
  controls,
  tasks,
  isCustomFramework,
  frameworkInstanceId,
  requirementKey,
}: RequirementControlsTableProps) {
  const t = useTranslations('frameworks');
  const { orgId } = useParams<{ orgId: string }>();
  const [searchTerm, setSearchTerm] = useState('');

  const columns = RequirementControlsTableColumns({
    tasks,
    isCustomFramework,
    frameworkInstanceId,
    requirementKey,
  });

  // Filter controls data based on search term
  const filteredControls = useMemo(() => {
    if (!controls?.length) return [];
    if (!searchTerm.trim()) return controls;

    const searchLower = searchTerm.toLowerCase();
    return controls.filter((control) => control.name.toLowerCase().includes(searchLower));
  }, [controls, searchTerm]);

  // Set up the controls table
  const table = useDataTable({
    data: filteredControls as OrganizationControlType[],
    columns,
    pageCount: 1,
    shallow: false,
    getRowId: (row) => row.id,
    initialState: {
      sorting: [{ id: 'name', desc: false }],
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center">
        <Input
          placeholder={t('searchControls')}
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-sm"
        />
      </div>
      <DataTable
        table={table.table}
        rowClickBasePath={`/${orgId}/controls`}
        getRowId={(row) => row.id}
      />
    </div>
  );
}
