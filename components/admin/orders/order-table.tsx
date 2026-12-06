'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AdminOrderRow } from '@/data/admin-order';
import { orderStatuses, paymentStatuses } from '@/data/order';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';
import { formatPrice } from '@/utils/money';
import { AdminRetry } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import {
  useDataTable,
  type DataTableColumn,
} from '../data-table/use-data-table';
import { OrderStatusBadge } from './order-status';
import { ordersPath } from './order-api';
import type { useServerTable } from '../data-table/use-server-table';

const empty: AdminOrderRow[] = [];
export function OrderTable({
  query,
  error,
  dateMode,
  startDate,
  endDate,
  onDateChange,
}: {
  query: ReturnType<typeof useServerTable<AdminOrderRow>>;
  error?: string;
  dateMode: 'all' | 'today' | 'week' | 'custom';
  startDate: string;
  endDate: string;
  onDateChange: (mode: 'all' | 'today' | 'week' | 'custom', start?: string, end?: string) => void;
}) {
  const { data: page, retry } = query;
  const data = page?.items;
  const t = useTranslations('admin.orders');
  const common = useTranslations('admin.common');
  const locale = useLocale();
  const columns = useMemo(
    (): DataTableColumn<AdminOrderRow>[] => [
      {
        accessorKey: 'reference',
        header: t('reference'),
        cell: ({ row }) => (
          <Link
            href={`${ordersPath}/${row.original.reference}`}
            className="font-mono font-medium text-brand-readable underline underline-offset-4"
          >
            <bdi>{row.original.reference}</bdi>
          </Link>
        ),
      },
      {
        id: 'customer',
        accessorFn: (order) =>
          `${order.customer.firstName} ${order.customer.lastName}`,
        header: t('customer'),
      },
      {
        accessorKey: 'createdAt',
        header: t('date'),
        cell: ({ row }) =>
          new Intl.DateTimeFormat(locale, {
            numberingSystem: 'latn',
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Amman',
          }).format(new Date(row.original.createdAt)),
      },
      {
        accessorKey: 'method',
        header: t('fulfillment'),
        filterFn: 'equals',
        cell: ({ row }) => t(row.original.method),
      },
      {
        accessorKey: 'totalFils',
        header: t('total'),
        cell: ({ row }) => formatPrice(row.original.totalFils, locale),
      },
      {
        accessorKey: 'orderStatus',
        header: t('orderStatus'),
        filterFn: 'equals',
        cell: ({ row }) => (
          <OrderStatusBadge status={row.original.orderStatus} />
        ),
      },
      {
        accessorKey: 'paymentStatus',
        header: t('paymentStatus'),
        filterFn: 'equals',
        cell: ({ row }) => (
          <OrderStatusBadge status={row.original.paymentStatus} />
        ),
      },
    ],
    [t, locale],
  );
  const table = useDataTable({
    ...query.tableOptions,
    data: data ?? empty,
    columns,
    getRowId: (order) => order.reference,
  });
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3">
        <Input
          className="min-w-44 flex-1"
          aria-label={t('search')}
          placeholder={t('search')}
          value={table.state.globalFilter ?? ''}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
        />
        <select aria-label={t('dateFilter')} value={dateMode}
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          onChange={event => onDateChange(event.target.value as typeof dateMode, startDate, endDate)}>
          <option value="all">{t('dateAll')}</option>
          <option value="today">{t('dateToday')}</option>
          <option value="week">{t('dateWeek')}</option>
          <option value="custom">{t('dateCustom')}</option>
        </select>
        {dateMode === 'custom' && <>
          <Input type="date" aria-label={t('dateStart')} value={startDate} max={endDate || undefined}
            onChange={event => {
              const start = event.target.value;
              onDateChange('custom', start, endDate && start > endDate ? start : endDate);
            }} />
          <Input type="date" aria-label={t('dateEnd')} value={endDate} min={startDate || undefined}
            onChange={event => {
              const end = event.target.value;
              onDateChange('custom', startDate && end < startDate ? end : startDate, end);
            }} />
        </>}
        {(
          [
            ['orderStatus', orderStatuses],
            ['paymentStatus', paymentStatuses],
            ['method', ['DELIVERY', 'PICKUP']],
          ] as const
        ).map(([column, options]) => (
          <select
            key={column}
            aria-label={t(column === 'method' ? 'fulfillment' : column)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
            value={String(table.getColumn(column)?.getFilterValue() ?? '')}
            onChange={(event) =>
              table
                .getColumn(column)
                ?.setFilterValue(event.target.value || undefined)
            }
          >
            <option value="">
              {t(
                column === 'method'
                  ? 'allMethods'
                  : column === 'paymentStatus'
                    ? 'allPayments'
                    : 'allStatuses',
              )}
            </option>
            {options.map((value) => (
              <option key={value} value={value}>
                {t(column === 'method' ? value : `statuses.${value}`)}
              </option>
            ))}
          </select>
        ))}
        <Button variant="outline" onClick={retry}>
          {t('refresh')}
        </Button>
      </div>
      <DataTable
        table={table}
        previousLabel={common('previous')}
        nextLabel={common('next')}
        loading={query.loading}
        loadingLabel={t('loading')}
        empty={
          error ? (
            <AdminRetry
              message={error}
              label={common('retry')}
              onRetry={retry}
            />
          ) : (
            <p
              role="status"
              className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground"
            >
              {t(
                dateMode !== 'all' || query.tableOptions.state.globalFilter ||
                  query.tableOptions.state.columnFilters.length
                  ? 'noMatches'
                  : 'empty',
              )}
            </p>
          )
        }
      />
    </>
  );
}
