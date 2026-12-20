import { useEffect, useMemo, useState } from 'react';
import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';

import type { SearchModuleFilter } from '@/lib/search';
import {
  fetchSearchPage,
  SEARCH_PAGE_SIZE,
  searchQueryKeys,
} from '@/repositories/search-repository';
import { getSessionMode } from '@/services/session';
import { useAuthStore } from '@/state/auth-store';

export const SEARCH_DEBOUNCE_MS = 300;

export function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    if (typeof value === 'string' && value.length === 0) {
      setDebounced(value);
      return;
    }
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

/**
 * Backend-backed global search hook. React Query owns cancellation, stale
 * response isolation (user/query/filter in the key), and page accumulation.
 * Local workspace state is never used as a search fallback.
 */
export function useGlobalSearch(
  query: string,
  moduleFilter: SearchModuleFilter,
  enabled: boolean,
) {
  const backendMode = getSessionMode() === 'backend';
  const authStatus = useAuthStore((state) => state.status);
  const userId = useAuthStore((state) => state.user?.id ?? '');
  const queryClient = useQueryClient();
  const trimmedQuery = query.trim();
  const debouncedQuery = useDebouncedValue(trimmedQuery, SEARCH_DEBOUNCE_MS);
  const canSearch =
    enabled && backendMode && authStatus === 'authenticated' && Boolean(userId);
  const activeQuery = canSearch ? debouncedQuery : '';
  const isDebouncing = canSearch && trimmedQuery.length > 0 && trimmedQuery !== debouncedQuery;

  const resultsKey = useMemo(
    () => searchQueryKeys.results(userId || 'anonymous', activeQuery, moduleFilter),
    [userId, activeQuery, moduleFilter],
  );

  const infinite = useInfiniteQuery({
    queryKey: resultsKey,
    queryFn: ({ pageParam, signal }) =>
      fetchSearchPage(
        {
          q: activeQuery,
          module: moduleFilter,
          page: pageParam,
          size: SEARCH_PAGE_SIZE,
        },
        signal,
      ),
    initialPageParam: 0,
    getNextPageParam: (lastPage) => (lastPage.hasMore ? lastPage.page + 1 : undefined),
    enabled: canSearch && activeQuery.length > 0,
    staleTime: 15_000,
    retry: 1,
  });

  // Cancel an in-flight page when the debounced query, filter, session, or
  // overlay visibility changes. The request signal aborts the HTTP call.
  useEffect(() => {
    return () => {
      void queryClient.cancelQueries({ queryKey: resultsKey });
    };
  }, [queryClient, resultsKey]);

  const results = useMemo(() => {
    if (isDebouncing || !infinite.data) return [];
    return infinite.data.pages.flatMap((page) => page.results);
  }, [infinite.data, isDebouncing]);

  const total = !isDebouncing && infinite.data ? infinite.data.pages[0]?.total ?? 0 : 0;
  const hasActiveQuery = canSearch && activeQuery.length > 0;
  const isLoading =
    canSearch &&
    trimmedQuery.length > 0 &&
    (isDebouncing ||
      (hasActiveQuery &&
        (infinite.isPending ||
          (infinite.isFetching && !infinite.data && !infinite.error))));

  return {
    canSearch,
    isUnavailable: !canSearch,
    debouncedQuery,
    isDebouncing,
    results,
    total,
    isLoading,
    isFetching: infinite.isFetching,
    error: canSearch && !isDebouncing ? infinite.error : null,
    hasNextPage: Boolean(infinite.hasNextPage),
    isFetchingNextPage: infinite.isFetchingNextPage,
    isFetchNextPageError: infinite.isFetchNextPageError,
    refetch: infinite.refetch,
    fetchNextPage: infinite.fetchNextPage,
  };
}
