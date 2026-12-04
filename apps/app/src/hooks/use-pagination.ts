'use client';

import { useEffect, useMemo, useState } from 'react';

interface UsePaginationProps<T> {
  items: T[];
  /** Starting page size. The reader can change it via handlePageSizeChange. */
  itemsPerPage?: number;
}

export function usePagination<T>({ items, itemsPerPage = 10 }: UsePaginationProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(itemsPerPage);

  // Calculate pagination
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const paginatedItems = useMemo(
    () => items.slice(startIndex, endIndex),
    [items, startIndex, endIndex],
  );

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
  };

  const handlePageSizeChange = (size: number) => {
    setPageSize(size);
    // Back to page 1: page 7 of 40 is page 28 of 100 at a smaller size, so
    // keeping the number would move the reader somewhere they did not ask for.
    setCurrentPage(1);
  };

  // Reset to page 1 when items change
  useEffect(() => {
    setCurrentPage(1);
  }, [items.length]);

  return {
    currentPage,
    totalPages,
    paginatedItems,
    totalItems: items.length,
    pageSize,
    handlePageChange,
    handlePageSizeChange,
  };
}

