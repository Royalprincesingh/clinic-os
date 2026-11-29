import { useCallback, useMemo, useState } from 'react';

export interface PaginationOptions {
  initialPage?: number;
  initialLimit?: number;
  initialSortBy?: string;
  initialSortOrder?: 'asc' | 'desc';
}

export function usePagination(options: PaginationOptions = {}) {
  const [page, setPage] = useState<number>(options.initialPage ?? 1);
  const [limit, setLimit] = useState<number>(options.initialLimit ?? 20);
  const [sortBy, setSortBy] = useState<string>(options.initialSortBy ?? 'createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(options.initialSortOrder ?? 'desc');
  const [search, setSearchState] = useState<string>('');

  const setSearch = useCallback((value: string) => {
    setSearchState(value);
    setPage(1);
  }, []);

  const toggleSort = useCallback(
    (column: string) => {
      if (sortBy === column) {
        setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortBy(column);
        setSortOrder('asc');
      }
      setPage(1);
    },
    [sortBy]
  );

  const changeLimit = useCallback((nextLimit: number) => {
    setLimit(nextLimit);
    setPage(1);
  }, []);

  const reset = useCallback(() => {
    setPage(options.initialPage ?? 1);
    setLimit(options.initialLimit ?? 20);
    setSortBy(options.initialSortBy ?? 'createdAt');
    setSortOrder(options.initialSortOrder ?? 'desc');
    setSearchState('');
  }, [options.initialLimit, options.initialPage, options.initialSortBy, options.initialSortOrder]);

  const queryParams = useMemo(
    () => ({
      page,
      limit,
      sortBy,
      sortOrder,
      ...(search.trim() ? { search: search.trim() } : {})
    }),
    [limit, page, search, sortBy, sortOrder]
  );

  return {
    page,
    limit,
    sortBy,
    sortOrder,
    search,
    setPage,
    setLimit: changeLimit,
    setSortBy,
    setSortOrder,
    setSearch,
    toggleSort,
    reset,
    queryParams
  };
}
