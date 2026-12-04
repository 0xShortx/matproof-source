'use client';

import * as React from 'react';

import {
  Button,
  DataTableFilters,
  DataTableHeader,
  DataTableSearch,
  HStack,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from '@matproof/ui';
import { ArrowDown, ArrowUp } from '@matproof/ui/icons';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { parseAsInteger, parseAsString, parseAsStringEnum, useQueryStates } from 'nuqs';
import { usePathname, useRouter } from '@/i18n/navigation';
import { StatusIndicator } from '@/components/status-indicator';
import type { FrameworkFilterOption, GetControlsResult } from '../data/queries';
import { CONTROL_PAGE_SIZES, CONTROL_STATUSES, DEFAULT_CONTROL_PAGE_SIZE } from '../data/validations';
import { getControlStatus } from '../lib/utils';

const ALL = 'all';

interface ControlsTableProps {
  promises: Promise<[GetControlsResult]>;
  frameworks: FrameworkFilterOption[];
}

function SortIcon({ desc }: { desc: boolean }) {
  return desc ? <ArrowDown size={14} /> : <ArrowUp size={14} />;
}

export function ControlsTable({ promises, frameworks }: ControlsTableProps) {
  const t = useTranslations('controls');
  const tc = useTranslations('common');
  const [{ data, pageCount, total }] = React.use(promises);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = React.useTransition();

  // Every control of the organization lives on the server. Search, sort and
  // page all go back to it. The old table only ever received the first page
  // and then filtered that page in the browser, which hid every control
  // beyond it.
  const [query, setQuery] = useQueryStates(
    {
      name: parseAsString.withDefault(''),
      status: parseAsStringEnum([...CONTROL_STATUSES]),
      frameworkInstanceId: parseAsString.withDefault(''),
      page: parseAsInteger.withDefault(1),
      perPage: parseAsInteger.withDefault(DEFAULT_CONTROL_PAGE_SIZE),
      sort: parseAsString.withDefault(''),
    },
    { shallow: false, startTransition, history: 'replace' },
  );

  const sortDesc = query.sort === 'name.desc';

  // The input stays responsive while the server query catches up.
  const [searchInput, setSearchInput] = React.useState(query.name);

  React.useEffect(() => {
    setSearchInput(query.name);
  }, [query.name]);

  React.useEffect(() => {
    if (searchInput === query.name) return;
    const timer = setTimeout(() => {
      void setQuery({ name: searchInput || null, page: null });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput, query.name, setQuery]);

  const toggleSort = React.useCallback(() => {
    void setQuery({ sort: sortDesc ? null : 'name.desc', page: null });
  }, [setQuery, sortDesc]);

  const handleOpenCreateControl = React.useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    params.set('create-control', 'true');
    router.push(`${pathname}?${params.toString()}`);
  }, [pathname, router, searchParams]);

  const handleViewControl = React.useCallback(
    (controlId: string) => {
      router.push(`${pathname}/${controlId}`);
    },
    [pathname, router],
  );

  const handleRowKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLTableRowElement>, controlId: string) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        handleViewControl(controlId);
      }
    },
    [handleViewControl],
  );

  const page = Math.min(Math.max(query.page, 1), pageCount);
  const firstRow = total === 0 ? 0 : (page - 1) * query.perPage + 1;
  const lastRow = Math.min(page * query.perPage, total);

  return (
    <div className="flex flex-col gap-4">
      <DataTableHeader>
        <DataTableSearch
          placeholder={t('searchControls')}
          value={searchInput}
          onChange={setSearchInput}
        />
        <DataTableFilters>
          <Select
            value={query.status ?? ALL}
            onValueChange={(value) =>
              void setQuery({ status: value === ALL ? null : (value as typeof query.status), page: null })
            }
          >
            <SelectTrigger aria-label={t('filterByStatus')}>
              <SelectValue placeholder={t('allStatuses')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('allStatuses')}</SelectItem>
              <SelectItem value="not_started">{t('statusNotStarted')}</SelectItem>
              <SelectItem value="in_progress">{t('statusInProgress')}</SelectItem>
              <SelectItem value="completed">{t('statusCompleted')}</SelectItem>
            </SelectContent>
          </Select>
          {frameworks.length > 0 && (
            <Select
              value={query.frameworkInstanceId || ALL}
              onValueChange={(value) =>
                void setQuery({ frameworkInstanceId: value === ALL ? null : value, page: null })
              }
            >
              <SelectTrigger aria-label={t('filterByFramework')}>
                <SelectValue placeholder={t('allFrameworks')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t('allFrameworks')}</SelectItem>
                {frameworks.map((framework) => (
                  <SelectItem key={framework.id} value={framework.id}>
                    {framework.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={handleOpenCreateControl}>{t('createControl')}</Button>
        </DataTableFilters>
      </DataTableHeader>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>
              <HStack gap="xs" align="center" style={{ cursor: 'pointer' }} onClick={toggleSort}>
                <span>{t('controlName')}</span>
                <SortIcon desc={sortDesc} />
              </HStack>
            </TableHead>
            {/* The description is what tells an auditor what a control named
                "Asset Return" actually asks for. It lived only on the detail
                page, so reading the list meant opening 100 controls one at a
                time. Hidden below md, where three columns already fill the row. */}
            <TableHead className="hidden md:table-cell">{t('description')}</TableHead>
            <TableHead>{t('frameworks')}</TableHead>
            <TableHead>{t('status')}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4}>
                <Text size="sm" variant="muted">
                  {t('noControlsFound')}
                </Text>
              </TableCell>
            </TableRow>
          ) : (
            data.map((control) => (
              <TableRow
                key={control.id}
                role="button"
                tabIndex={0}
                onClick={() => handleViewControl(control.id)}
                onKeyDown={(event) => handleRowKeyDown(event, control.id)}
              >
                <TableCell>
                  <Text size="sm" weight="medium">
                    {control.name}
                  </Text>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <span className="line-clamp-2 block max-w-[420px] text-sm text-muted-foreground">
                    {control.description || '—'}
                  </span>
                </TableCell>
                <TableCell>
                  <Text size="sm" variant="muted">
                    {Array.from(
                      new Set(
                        control.requirementsMapped.map(
                          (mapping) => mapping.frameworkInstance.framework.name,
                        ),
                      ),
                    ).join(', ') || '—'}
                  </Text>
                </TableCell>
                <TableCell>
                  <StatusIndicator status={getControlStatus(control)} />
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <HStack align="center" justify="between" gap="md">
        <Text size="sm" variant="muted">
          {t('showingControls', { from: firstRow, to: lastRow, total })}
        </Text>
        <HStack align="center" gap="sm">
          <Select
            value={String(query.perPage)}
            onValueChange={(value) => void setQuery({ perPage: Number(value), page: null })}
          >
            <SelectTrigger aria-label={t('rowsPerPage')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONTROL_PAGE_SIZES.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1 || isPending}
            onClick={() => void setQuery({ page: page - 1 <= 1 ? null : page - 1 })}
          >
            {tc('previous')}
          </Button>
          <Text size="sm" variant="muted">
            {t('pageOf', { page, pageCount })}
          </Text>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= pageCount || isPending}
            onClick={() => void setQuery({ page: page + 1 })}
          >
            {tc('next')}
          </Button>
        </HStack>
      </HStack>
    </div>
  );
}
