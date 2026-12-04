'use client';

import type { Control, FrameworkEditorRequirement, Task } from '@db';
import { Heading, Text } from '@matproof/ui';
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
import { Laptop } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';
import { PaginationControls } from '@/components/pagination-controls';
import { usePagination } from '@/hooks/use-pagination';
import { Fragment, useMemo, useState } from 'react';
import { StatusIndicator } from '@/components/status-indicator';
import type { StatusType } from '@/components/status-indicator';
import { getControlStatus } from '../../lib/utils';
import type { FrameworkInstanceWithControls } from '../../types';
import { AddCustomRequirementSheet } from './AddCustomRequirementSheet';
import {
  LinkRequirementSheet,
  type LinkableRequirement,
} from './LinkRequirementSheet';

interface RequirementItem extends FrameworkEditorRequirement {
  mappedControlsCount: number;
  status: StatusType;
  deviceCoverage: { passing: number; failing: number } | null;
}

/**
 * Bucket for requirements that declare no scope at all.
 *
 * A framework can hold rows whose proportionality is genuinely unknown — DORA
 * in production carries requirements from two older generations. Letting those
 * quietly pass every scope filter makes the header count irreconcilable with
 * the chip counts; excluding them hides live requirements. So they get their
 * own chip: visible, countable, and selectable.
 */
const UNSCOPED = '__unscoped__';

const SEVERITY_STYLES: Record<string, string> = {
  critical: 'bg-destructive/15 text-destructive font-semibold',
  high: 'bg-destructive/10 text-destructive',
  medium: 'bg-warning/10 text-warning-foreground',
  low: 'bg-primary/10 text-primary',
};

function SeverityBadge({ severity }: { severity: string | null | undefined }) {
  if (!severity) return null;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY_STYLES[severity] ?? 'bg-muted text-muted-foreground'}`}
    >
      {severity}
    </span>
  );
}

function FilterChip({
  label,
  count,
  active,
  onToggle,
}: {
  label: string;
  count: number;
  active: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
        active
          ? 'border-primary bg-primary/10 text-primary font-medium'
          : 'border-border text-muted-foreground hover:bg-muted'
      }`}
    >
      {label}
      <span className="tabular-nums opacity-70">{count}</span>
    </button>
  );
}

export function FrameworkRequirements({
  requirementDefinitions,
  frameworkInstanceWithControls,
  tasks,
  deviceCoverageByRequirement = {},
  linkableRequirements = [],
}: {
  requirementDefinitions: FrameworkEditorRequirement[];
  frameworkInstanceWithControls: FrameworkInstanceWithControls;
  tasks: (Task & { controls: Control[] })[];
  deviceCoverageByRequirement?: Record<string, { passing: number; failing: number }>;
  linkableRequirements?: LinkableRequirement[];
}) {
  const t = useTranslations('frameworks');
  const tc = useTranslations('common');
  const router = useRouter();
  const { orgId, frameworkInstanceId } = useParams<{
    orgId: string;
    frameworkInstanceId: string;
  }>();
  const [searchTerm, setSearchTerm] = useState('');
  // Scope tags carry proportionality ("All", "Cat 1-2", "Cat 3" on DORA). A
  // filter matters because a framework can be a third larger than the part
  // that actually applies to a given entity.
  const [activeTags, setActiveTags] = useState<string[]>([]);
  const [activeSeverities, setActiveSeverities] = useState<string[]>([]);

  const items = useMemo(() => {
    return requirementDefinitions.map((def) => {
      const mappedControls = frameworkInstanceWithControls.controls.filter(
        (control) =>
          control.requirementsMapped?.some((reqMap) => reqMap.requirementId === def.id) ?? false,
      );

      // Derive requirement status from its mapped controls
      let status: StatusType = 'not_started';
      if (mappedControls.length > 0) {
        const controlStatuses = mappedControls.map((control) =>
          getControlStatus(control.policies, tasks, control.id),
        );
        const allCompleted = controlStatuses.every((s) => s === 'completed');
        const allNotStarted = controlStatuses.every((s) => s === 'not_started');
        if (allCompleted) {
          status = 'completed';
        } else if (allNotStarted) {
          status = 'not_started';
        } else {
          status = 'in_progress';
        }
      }

      const coverage = deviceCoverageByRequirement[def.id] ?? null;

      return {
        ...def,
        mappedControlsCount: mappedControls.length,
        status,
        deviceCoverage: coverage,
      };
    });
  }, [
    requirementDefinitions,
    frameworkInstanceWithControls.controls,
    tasks,
    deviceCoverageByRequirement,
  ]);

  // Chip options come from the data, so any framework that carries tags or
  // severities gets the filters and the rest are unaffected.
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    let unscoped = 0;
    for (const item of items) {
      if (!item.tags?.length) {
        unscoped += 1;
        continue;
      }
      for (const tag of item.tags) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
    const entries = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    // Only worth offering once something IS scoped, and always last.
    if (unscoped > 0 && entries.length > 0) entries.push([UNSCOPED, unscoped]);
    return entries;
  }, [items]);

  const availableSeverities = useMemo(() => {
    const order = ['critical', 'high', 'medium', 'low'];
    const counts = new Map<string, number>();
    for (const item of items) {
      if (item.severity) counts.set(item.severity, (counts.get(item.severity) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]));
  }, [items]);

  const filteredItems = useMemo(() => {
    const lowerSearch = searchTerm.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTags.length) {
        const matched = item.tags?.length
          ? item.tags.some((tag) => activeTags.includes(tag))
          : activeTags.includes(UNSCOPED);
        if (!matched) return false;
      }
      if (activeSeverities.length && !(item.severity && activeSeverities.includes(item.severity))) return false;
      if (!lowerSearch) return true;
      return (
        item.name.toLowerCase().includes(lowerSearch) ||
        item.description?.toLowerCase().includes(lowerSearch) ||
        item.identifier?.toLowerCase().includes(lowerSearch) ||
        item.module?.toLowerCase().includes(lowerSearch) ||
        item.tags?.some((tag) => tag.toLowerCase().includes(lowerSearch))
      );
    });
  }, [items, searchTerm, activeTags, activeSeverities]);

  // Paginate before grouping. Grundschutz++ ships 999 requirements and the
  // table rendered every one of them in a single pass. Search still filters the
  // full set, not the current page.
  //
  // Opens at 10 rather than 25: a screenful of requirements is easier to read
  // than a wall of them, and the size selector means anyone who wants the
  // longer view can take it rather than having it chosen for them.
  const {
    currentPage,
    totalPages,
    paginatedItems,
    pageSize,
    handlePageChange,
    handlePageSizeChange,
  } = usePagination({ items: filteredItems, itemsPerPage: 10 });

  // Group items by module when modules are present. Grouping runs over the
  // current page, so a module heading describes the rows directly beneath it
  // rather than a count the reader cannot see.
  // Counts for the group headings come from the FILTERED set, not the current
  // page. Grouping runs per page, so "(10)" beside a heading used to mean "ten
  // on this page" while the cluster held twenty-one.
  const moduleTotals = useMemo(() => {
    const totals = new Map<string, number>();
    for (const item of filteredItems) {
      const key = item.module || 'Other';
      totals.set(key, (totals.get(key) ?? 0) + 1);
    }
    return totals;
  }, [filteredItems]);

  const hasModules = paginatedItems.some((item) => item.module);
  const groupedItems = useMemo(() => {
    if (!hasModules) return null;
    const groups: Record<string, RequirementItem[]> = {};
    for (const item of paginatedItems) {
      const key = item.module || 'Other';
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    }
    return groups;
  }, [paginatedItems, hasModules]);

  const handleRowClick = (requirementId: string) => {
    router.push(`/${orgId}/frameworks/${frameworkInstanceId}/requirements/${requirementId}`);
  };

  // Custom frameworks are org-scoped (organizationId set). Only those
  // accept new requirements via the customer-facing UI — platform
  // frameworks evolve via framework versioning, not ad-hoc additions.
  const isCustomFramework =
    frameworkInstanceWithControls.framework.organizationId !== null;

  if (!items?.length) {
    if (!isCustomFramework) {
      return null;
    }
    // Empty custom framework — render the header + Add button so the
    // customer has a way to populate it.
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Heading level="2">
            {t('requirementsCount', { count: 0 })}
          </Heading>
          <AddCustomRequirementSheet
            frameworkInstanceId={frameworkInstanceWithControls.id}
          />
        </div>
        <p className="text-sm text-muted-foreground">
          {t('emptyCustomRequirements')}
        </p>
      </div>
    );
  }

  const hasDeviceCoverage = filteredItems.some((item) => item.deviceCoverage);

  const renderRow = (item: RequirementItem) => (
    <TableRow
      key={item.id}
      role="button"
      tabIndex={0}
      onClick={() => handleRowClick(item.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleRowClick(item.id);
        }
      }}
    >
      <TableCell>
        <div className="max-w-[280px]">
          <span className="line-clamp-2 text-sm">{item.name}</span>
          {item.identifier && (
            <span className="mt-0.5 block text-xs text-muted-foreground">{item.identifier}</span>
          )}
        </div>
      </TableCell>
      <TableCell className="hidden md:table-cell">
        <span className="line-clamp-2 max-w-[300px] text-sm text-muted-foreground">
          {item.description}
        </span>
      </TableCell>
      {hasModules && (
        <TableCell className="hidden lg:table-cell">
          <SeverityBadge severity={item.severity} />
        </TableCell>
      )}
      <TableCell>
        <StatusIndicator status={item.status} />
      </TableCell>
      <TableCell>
        <Text size="sm" variant="muted">
          {item.mappedControlsCount}
        </Text>
      </TableCell>
      {hasDeviceCoverage && (
        <TableCell className="hidden lg:table-cell">
          {item.deviceCoverage ? (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
                item.deviceCoverage.failing === 0
                  ? 'bg-primary/10 text-primary'
                  : 'bg-destructive/10 text-destructive'
              }`}
            >
              <Laptop className="h-3 w-3" />
              {item.deviceCoverage.passing}/
              {item.deviceCoverage.passing + item.deviceCoverage.failing}
            </span>
          ) : (
            <Text size="sm" variant="muted">
              —
            </Text>
          )}
        </TableCell>
      )}
    </TableRow>
  );

  const colCount = (hasModules ? 5 : 4) + (hasDeviceCoverage ? 1 : 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <Heading level="2">
          {t('requirementsCount', { count: filteredItems.length })}
        </Heading>
        {isCustomFramework && (
          <div className="flex gap-2 flex-wrap">
            <AddCustomRequirementSheet
              frameworkInstanceId={frameworkInstanceWithControls.id}
            />
            <LinkRequirementSheet
              frameworkInstanceId={frameworkInstanceWithControls.id}
              linkableRequirements={linkableRequirements}
            />
          </div>
        )}
      </div>
      <div className="w-full max-w-sm">
        <InputGroup>
          <InputGroupAddon>
            <Search size={16} />
          </InputGroupAddon>
          <InputGroupInput
            placeholder={t('searchRequirements')}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
        </InputGroup>
      </div>
      {(availableTags.length > 1 || availableSeverities.length > 0) && (
        <div className="flex flex-col gap-2">
          {availableTags.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="min-w-16 text-sm text-muted-foreground">
                {t('filterScope')}
              </span>
              {availableTags.map(([tag, count]) => (
                <FilterChip
                  key={tag}
                  label={tag === UNSCOPED ? t('filterUnscoped') : tag}
                  count={count}
                  active={activeTags.includes(tag)}
                  onToggle={() =>
                    setActiveTags((prev) =>
                      prev.includes(tag) ? prev.filter((t2) => t2 !== tag) : [...prev, tag],
                    )
                  }
                />
              ))}
            </div>
          )}
          {availableSeverities.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="min-w-16 text-sm text-muted-foreground">
                {t('filterSeverity')}
              </span>
              {availableSeverities.map(([severity, count]) => (
                <FilterChip
                  key={severity}
                  label={severity}
                  count={count}
                  active={activeSeverities.includes(severity)}
                  onToggle={() =>
                    setActiveSeverities((prev) =>
                      prev.includes(severity)
                        ? prev.filter((s) => s !== severity)
                        : [...prev, severity],
                    )
                  }
                />
              ))}
            </div>
          )}
          {(activeTags.length > 0 || activeSeverities.length > 0) && (
            <button
              type="button"
              onClick={() => {
                setActiveTags([]);
                setActiveSeverities([]);
              }}
              className="self-start text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground"
            >
              {t('clearFilters')}
            </button>
          )}
        </div>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{tc('name')}</TableHead>
            <TableHead className="hidden md:table-cell">{tc('description')}</TableHead>
            {hasModules && (
              <TableHead className="hidden lg:table-cell">Severity</TableHead>
            )}
            <TableHead>{tc('status')}</TableHead>
            <TableHead>{t('controls')}</TableHead>
            {hasDeviceCoverage && (
              <TableHead className="hidden lg:table-cell">Devices</TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {filteredItems.length === 0 ? (
            <TableRow>
              <TableCell colSpan={colCount}>
                <Text size="sm" variant="muted">
                  {t('noRequirementsFound')}
                </Text>
              </TableCell>
            </TableRow>
          ) : groupedItems ? (
            Object.entries(groupedItems).map(([module, moduleItems]) => (
              <Fragment key={module}>
                <TableRow>
                  <TableCell
                    colSpan={colCount}
                    className="bg-muted/50 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    {module}
                    <span className="ml-2 font-normal">
                      ({moduleTotals.get(module) ?? moduleItems.length})
                    </span>
                  </TableCell>
                </TableRow>
                {moduleItems.map(renderRow)}
              </Fragment>
            ))
          ) : (
            paginatedItems.map(renderRow)
          )}
        </TableBody>
      </Table>
      {filteredItems.length > 0 && (
        <PaginationControls
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={handlePageChange}
          pageSize={pageSize}
          onPageSizeChange={handlePageSizeChange}
          shownCount={paginatedItems.length}
          totalCount={filteredItems.length}
        />
      )}
    </div>
  );
}
