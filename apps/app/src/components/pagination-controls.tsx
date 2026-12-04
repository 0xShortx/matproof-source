'use client';

import { Button } from '@matproof/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@matproof/ui/select';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Matches the sizes the app's other pagers offer, plus 100 for long catalogues. */
const DEFAULT_PAGE_SIZE_OPTIONS = [5, 10, 25, 50, 100];

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  /** Current page size. Omit both this and onPageSizeChange to hide the selector. */
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  pageSizeOptions?: number[];
  /** Rows on the current page — the "Showing N of M" numerator. */
  shownCount: number;
  /** Total rows across all pages. */
  totalCount: number;
  /**
   * Optional plural noun for the summary, e.g. "answers". Omit on localized
   * screens rather than hardcoding English — "Showing 25 of 999" reads fine
   * under a heading that already names what is being counted.
   */
  itemLabel?: string;
}

/**
 * Prev/next pager for client-side paginated lists, pairing with `usePagination`.
 *
 * Extracted from the markup the knowledge-base sections had each inlined, so a
 * long list gets a pager without a fifth copy of the same buttons.
 *
 * The summary line renders even on a single page — it is the only thing telling
 * the reader that a list of 999 is showing 25, which is exactly the confusion a
 * pager is meant to remove. The buttons hide when there is nothing to page to.
 */
export function PaginationControls({
  currentPage,
  totalPages,
  onPageChange,
  pageSize,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  shownCount,
  totalCount,
  itemLabel,
}: PaginationControlsProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/30 pt-4">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <span>
          Showing {shownCount} of {totalCount}
          {itemLabel ? ` ${itemLabel}` : ''}
        </span>
        {pageSize !== undefined && onPageSizeChange && (
          <div className="flex items-center gap-2">
            <Select
              value={pageSize.toString()}
              onValueChange={(value) => onPageSizeChange(Number(value))}
            >
              <SelectTrigger className="h-8 w-20">
                <SelectValue placeholder={pageSize} />
              </SelectTrigger>
              <SelectContent side="top">
                {pageSizeOptions.map((size) => (
                  <SelectItem key={size} value={size.toString()}>
                    {size}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="whitespace-nowrap">per page</span>
          </div>
        )}
      </div>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <div className="text-sm text-muted-foreground whitespace-nowrap">
            Page {currentPage} of {totalPages}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
