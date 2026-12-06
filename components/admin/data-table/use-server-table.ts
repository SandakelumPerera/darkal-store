'use client';

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { functionalUpdate, type ColumnFiltersState, type PaginationState, type SortingState } from '@tanstack/react-table';
import type { AdminPage } from '@/data/admin-page';
import { adminRequest } from '../admin-api';

export type ServerTableView = { search: string; filters: ColumnFiltersState; sorting: SortingState; pagination: PaginationState;
  dateMode?: 'all' | 'today' | 'week' | 'custom'; startDate?: string; endDate?: string };
export const initialServerTableView: ServerTableView = {
  search: '', filters: [], sorting: [], pagination: { pageIndex: 0, pageSize: 10 },
};

export function serverTableParams(view: ServerTableView, search: string, locale: string) {
  const params = new URLSearchParams({ page: String(view.pagination.pageIndex + 1), pageSize: String(view.pagination.pageSize), locale });
  if (search.trim()) params.set('search', search.trim());
  for (const filter of view.filters) if (filter.value !== undefined && filter.value !== '') params.set(filter.id, String(filter.value));
  if (view.dateMode && view.dateMode !== 'all') {
    params.set('dateMode', view.dateMode);
    if (view.dateMode === 'custom') {
      if (view.startDate) params.set('startDate', view.startDate);
      if (view.endDate) params.set('endDate', view.endDate);
    }
  }
  const sort = view.sorting[0];
  if (sort) { params.set('sortBy', sort.id); params.set('sortDirection', sort.desc ? 'desc' : 'asc'); }
  return params;
}

export function useServerTable<T>(endpoint: string, view: ServerTableView, setView: Dispatch<SetStateAction<ServerTableView>>,
  locale: string, pollMs?: number) {
  const [search, setSearch] = useState(view.search);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: AdminPage<T>; error?: unknown } | null>(null);
  const inFlight = useRef<AbortController | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSearch(view.search), 300);
    return () => clearTimeout(timer);
  }, [view.search]);
  const url = `${endpoint}?${serverTableParams(view, search, locale)}`;
  const key = `${url}:${attempt}`;
  useEffect(() => {
    if (search !== view.search) return;
    const controller = new AbortController();
    inFlight.current = controller;
    adminRequest<AdminPage<T>>(url, { signal: controller.signal, cache: 'no-store' }).then(
      data => { if (!controller.signal.aborted) setResult({ key, data }); },
      error => { if (!controller.signal.aborted) setResult({ key, error }); },
    ).finally(() => { if (inFlight.current === controller) inFlight.current = null; });
    return () => { controller.abort(); if (inFlight.current === controller) inFlight.current = null; };
  }, [url, key, search, view.search]);
  const retry = useCallback(() => setAttempt(value => value + 1), []);
  useEffect(() => {
    if (!pollMs) return;
    const refresh = () => { if (!document.hidden && !inFlight.current) retry(); };
    const visible = () => { if (!document.hidden && !inFlight.current) retry(); };
    const timer = window.setInterval(refresh, pollMs);
    document.addEventListener('visibilitychange', visible);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [pollMs, retry]);
  // Hide snapshots from a previous query immediately, including during debounce.
  const current = result?.key === key && search === view.search ? result : null;
  const data = current?.data;
  const pagination = { ...view.pagination, pageIndex: data ? data.page - 1 : view.pagination.pageIndex };
  return {
    data, error: current?.error, loading: !current,
    retry,
    tableOptions: {
      manualPagination: true, manualFiltering: true, manualSorting: true, enableMultiSort: false, autoResetPageIndex: false,
      pageCount: data?.pageCount ?? 0,
      state: { pagination, globalFilter: view.search, columnFilters: view.filters, sorting: view.sorting },
      onPaginationChange: (update: Parameters<typeof functionalUpdate<PaginationState>>[0]) =>
        setView(current => ({ ...current, pagination: functionalUpdate(update, pagination) })),
      onGlobalFilterChange: (update: Parameters<typeof functionalUpdate<string>>[0]) =>
        setView(current => ({ ...current, search: String(functionalUpdate(update, current.search) ?? ''), pagination: { ...current.pagination, pageIndex: 0 } })),
      onColumnFiltersChange: (update: Parameters<typeof functionalUpdate<ColumnFiltersState>>[0]) =>
        setView(current => ({ ...current, filters: functionalUpdate(update, current.filters), pagination: { ...current.pagination, pageIndex: 0 } })),
      onSortingChange: (update: Parameters<typeof functionalUpdate<SortingState>>[0]) =>
        setView(current => ({ ...current, sorting: functionalUpdate(update, current.sorting), pagination: { ...current.pagination, pageIndex: 0 } })),
    },
  };
}
