'use client';

import type { Control, FrameworkEditorRequirement, Task } from '@db';
import { Card, CardContent, CardHeader, CardTitle } from '@matproof/ui/card';
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@matproof/ui';
import { Search } from '@matproof/ui/icons';
import { Target } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { PaginationControls } from '@/components/pagination-controls';
import { usePagination } from '@/hooks/use-pagination';
import { StatusIndicator, type StatusType } from '@/components/status-indicator';
import { getControlStatus } from '../../lib/utils';
import type { FrameworkInstanceWithControls } from '../../types';

/**
 * The controls side of the framework overview.
 *
 * The page used to report the framework's progress as three numbers — complete,
 * in progress, total — with no way to see which control was which. An auditor
 * reading "45 of 101 complete" has no route from that figure to the control it
 * is talking about, so the question "where do we actually stand?" could only be
 * answered by opening the Controls list in another tab and matching by hand.
 *
 * One row per control: the name, the requirements of THIS framework it covers,
 * and the status rolled up over them.
 */
interface FrameworkControlsProps {
  frameworkInstanceWithControls: FrameworkInstanceWithControls;
  requirementDefinitions: FrameworkEditorRequirement[];
  tasks: (Task & { controls: Control[] })[];
}

interface ControlRow {
  id: string;
  name: string;
  description: string;
  requirementLabels: string[];
  status: StatusType;
}

export function FrameworkControls({
  frameworkInstanceWithControls,
  requirementDefinitions,
  tasks,
}: FrameworkControlsProps) {
  const router = useRouter();
  const { orgId } = useParams<{ orgId: string }>();
  const [searchTerm, setSearchTerm] = useState('');

  const requirementLabelById = useMemo(() => {
    const labels = new Map<string, string>();
    for (const definition of requirementDefinitions) {
      labels.set(definition.id, definition.identifier || definition.name);
    }
    return labels;
  }, [requirementDefinitions]);

  const rows: ControlRow[] = useMemo(() => {
    return frameworkInstanceWithControls.controls
      .map((control) => {
        // Only the requirements of this framework. A control carries mappings
        // for every framework it serves, and listing DORA articles under
        // ISO 27001 is exactly the kind of mismatch this page is meant to end.
        const requirementLabels = (control.requirementsMapped ?? [])
          .filter(
            (mapping) =>
              mapping.frameworkInstanceId === frameworkInstanceWithControls.id &&
              requirementLabelById.has(mapping.requirementId),
          )
          .map((mapping) => requirementLabelById.get(mapping.requirementId)!)
          .sort((left, right) => left.localeCompare(right));

        return {
          id: control.id,
          name: control.name,
          description: control.description,
          requirementLabels: Array.from(new Set(requirementLabels)),
          status: getControlStatus(control.policies, tasks, control.id),
        };
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }, [
    frameworkInstanceWithControls.controls,
    frameworkInstanceWithControls.id,
    requirementLabelById,
    tasks,
  ]);

  const filteredRows = useMemo(() => {
    const needle = searchTerm.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter(
      (row) =>
        row.name.toLowerCase().includes(needle) ||
        row.description?.toLowerCase().includes(needle) ||
        row.requirementLabels.some((label) => label.toLowerCase().includes(needle)),
    );
  }, [rows, searchTerm]);

  const {
    currentPage,
    totalPages,
    paginatedItems,
    pageSize,
    handlePageChange,
    handlePageSizeChange,
  } = usePagination({ items: filteredRows, itemsPerPage: 10 });

  if (rows.length === 0) return null;

  return (
    <Card>
      <CardHeader className="gap-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Target className="h-4 w-4" />
          Controls ({rows.length})
        </CardTitle>
        <InputGroup>
          <InputGroupAddon>
            <Search size={16} />
          </InputGroupAddon>
          <InputGroupInput
            placeholder="Search controls"
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </InputGroup>
      </CardHeader>
      <CardContent className="space-y-4">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Control</TableHead>
              <TableHead className="hidden lg:table-cell">Requirements</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {paginatedItems.map((row) => (
              <TableRow
                key={row.id}
                role="button"
                tabIndex={0}
                onClick={() => router.push(`/${orgId}/controls/${row.id}`)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    router.push(`/${orgId}/controls/${row.id}`);
                  }
                }}
              >
                <TableCell>
                  <div className="max-w-[320px]">
                    <span className="text-sm font-medium">{row.name}</span>
                    {row.description && (
                      <span className="mt-0.5 line-clamp-2 block text-xs text-muted-foreground">
                        {row.description}
                      </span>
                    )}
                  </div>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {row.requirementLabels.length === 0 ? (
                    <span className="text-xs text-muted-foreground">—</span>
                  ) : (
                    <span className="line-clamp-2 block max-w-[280px] font-mono text-xs text-muted-foreground">
                      {row.requirementLabels.join(', ')}
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  <StatusIndicator status={row.status} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>

        {totalPages > 1 && (
          <PaginationControls
            currentPage={currentPage}
            totalPages={totalPages}
            pageSize={pageSize}
            shownCount={paginatedItems.length}
            totalCount={filteredRows.length}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
          />
        )}
      </CardContent>
    </Card>
  );
}
