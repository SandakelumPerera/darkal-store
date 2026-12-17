'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  initialServerTableView,
  useServerTable,
} from '../data-table/use-server-table';
import type { AdminOrderRow } from '@/data/admin-order';
import { orderErrorCode } from './order-api';
import { OrderTable } from './order-table';
import { jordanToday } from '@/lib/admin-order-dates';

export function OrderList() {
  const t = useTranslations('admin.orders');
  const locale = useLocale();
  const [view, setView] = useState({
    ...initialServerTableView,
    sorting: [{ id: 'createdAt', desc: true }],
  });
  const query = useServerTable<AdminOrderRow>(
    '/api/admin/orders',
    view,
    setView,
    locale,
    30_000,
  );
  const code = query.error ? orderErrorCode(query.error) : null;
  return (
    <section>
      <h1 className="mb-2 text-3xl font-semibold">{t('title')}</h1>
      <p className="mb-5 text-muted-foreground">{t('description')}</p>
      <OrderTable
        query={query}
        dateMode={view.dateMode ?? 'all'}
        startDate={view.startDate ?? ''}
        endDate={view.endDate ?? ''}
        onDateChange={(dateMode, startDate, endDate) => setView(current => {
          const resolvedStart = startDate || jordanToday();
          const resolvedEnd = endDate || jordanToday();
          return {
            ...current,
            dateMode,
            startDate: dateMode === 'custom' ? resolvedStart : undefined,
            endDate: dateMode === 'custom' ? (resolvedStart > resolvedEnd ? resolvedStart : resolvedEnd) : undefined,
            pagination: { ...current.pagination, pageIndex: 0 },
          };
        })}
        error={code ? t(t.has(code) ? code : 'loadFailed') : undefined}
      />
    </section>
  );
}
