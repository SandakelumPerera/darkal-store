'use client';

import {
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFns,
  globalFilteringFeature,
  metaHelper,
  rowPaginationFeature,
  rowSortingFeature,
  sortFns,
  tableFeatures,
  useTable,
  type ColumnDef,
  type ReactTable,
  type RowData,
  type TableOptions,
} from '@tanstack/react-table';
import type { ReactNode } from 'react';

const features = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  filterFns,
  sortFns,
  columnMeta: metaHelper<{ align?: 'end'; skeleton?: ReactNode }>(),
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
});

export type DataTableColumn<T extends RowData> = ColumnDef<typeof features, T>;
export type DataTableInstance<T extends RowData> = ReactTable<typeof features, T>;

export function useDataTable<T extends RowData>(options: Omit<TableOptions<typeof features, T>, 'features'>) {
  return useTable({
    ...options,
    features,
    initialState: {
      ...options.initialState,
      pagination: {
        pageIndex: 0,
        ...options.initialState?.pagination,
        pageSize: Math.max(1, Math.min(options.initialState?.pagination?.pageSize ?? 10, 50)),
      },
    },
  });
}
