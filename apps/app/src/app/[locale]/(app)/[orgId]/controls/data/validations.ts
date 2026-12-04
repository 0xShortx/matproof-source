import { getSortingStateParser } from '@/lib/parsers';
import { Control } from '@db';
import {
  createSearchParamsCache,
  parseAsInteger,
  parseAsString,
  parseAsStringEnum,
} from 'nuqs/server';

/**
 * The three states `getControlStatus` can return (see ../lib/utils.ts).
 * Status is derived from the linked policies and tasks, not stored, so the
 * filter is translated into relation predicates in ./queries.ts.
 */
export const CONTROL_STATUSES = ['not_started', 'in_progress', 'completed'] as const;
export type ControlStatusFilter = (typeof CONTROL_STATUSES)[number];

export const CONTROL_PAGE_SIZES = [25, 50, 100] as const;
export const DEFAULT_CONTROL_PAGE_SIZE = 25;

export const searchParamsCache = createSearchParamsCache({
  page: parseAsInteger.withDefault(1),
  perPage: parseAsInteger.withDefault(DEFAULT_CONTROL_PAGE_SIZE),
  // Ascending by name. The old default was descending, while the table sorted
  // ascending in the browser, so the user saw the last page sorted forwards.
  sort: getSortingStateParser<Control>().withDefault([{ id: 'name', desc: false }]),
  name: parseAsString.withDefault(''),
  status: parseAsStringEnum([...CONTROL_STATUSES]),
  frameworkInstanceId: parseAsString.withDefault(''),
});

export type GetControlSchema = Awaited<ReturnType<typeof searchParamsCache.parse>>;
