'use client';

import type { RowData } from '@tanstack/react-table';
import { useEffect, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronsUpDown } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { DataTablePagination } from './data-table-pagination';
import type { DataTableInstance } from './use-data-table';

type Props<T extends RowData> = {
  table: DataTableInstance<T>;
  empty: ReactNode;
  previousLabel: string;
  nextLabel: string;
  loading?: boolean;
  loadingLabel?: string;
  rowClassName?: (entry: T) => string | undefined;
  cellClassName?: (entry: T, columnId: string) => string | undefined;
};

export function DataTable<T extends RowData>({ table, empty, previousLabel, nextLabel, loading = false, loadingLabel, rowClassName, cellClassName }: Props<T>) {
  const pageCount = table.getPageCount();
  const { pageIndex } = table.state.pagination;
  const lastPage = Math.max(0, pageCount - 1);

  useEffect(() => {
    if (!loading && pageIndex > lastPage) table.setPageIndex(lastPage);
  }, [lastPage, pageIndex, table, loading]);

  if (!loading && !pageCount) return empty;

  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
      {loading && <p role="status" className="sr-only">{loadingLabel}</p>}
      <Table aria-busy={loading}>
        <TableHeader className="border-b bg-muted/50 text-muted-foreground">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id}>
              {group.headers.map((header) => {
                const { column } = header;
                const sorted = column.getIsSorted();
                const direction = sorted === 'asc' ? 'ascending' : 'descending';
                const Icon = sorted === 'asc' ? ArrowUp : sorted === 'desc' ? ArrowDown : ChevronsUpDown;
                return (
                  <TableHead
                    key={header.id}
                    colSpan={header.colSpan}
                    className={column.columnDef.meta?.align === 'end' ? 'text-end' : undefined}
                    aria-sort={sorted ? direction : undefined}
                  >
                    {header.isPlaceholder ? null : column.getCanSort() ? (
                      <button type="button" disabled={loading} className="inline-flex items-center gap-1 hover:text-foreground" onClick={column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        <Icon className="size-3" aria-hidden />
                      </button>
                    ) : <table.FlexRender header={header} />}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody className="divide-y">
          {loading ? Array.from({ length: table.state.pagination.pageSize }, (_, index) => (
            <TableRow key={`skeleton-${index}`} aria-hidden="true">
              {table.getVisibleLeafColumns().map((column) => (
                <TableCell key={column.id}>
                  {column.columnDef.meta?.skeleton ?? <Skeleton className="h-4 w-24 max-w-full" />}
                </TableCell>
              ))}
            </TableRow>
          )) : table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} className={rowClassName?.(row.original) ?? 'hover:bg-muted/30'}>
              {row.getVisibleCells().map((cell) => (
                <TableCell key={cell.id} className={cellClassName?.(row.original, cell.column.id)}><table.FlexRender cell={cell} /></TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {!loading && pageCount > 1 && (
        <DataTablePagination
          pageIndex={Math.min(pageIndex, lastPage)}
          pageCount={pageCount}
          onPageChange={table.setPageIndex}
          previousLabel={previousLabel}
          nextLabel={nextLabel}
        />
      )}
    </div>
  );
}
