'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Package } from 'lucide-react';
import type { AdminProduct } from '@/data/admin-product';
import type { Locale } from '@/utils/i18n/routing';
import { AdminRetry } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { productColumns } from './product-columns';
import { ProductTableToolbar } from './product-table-toolbar';
import type { useServerTable } from '../data-table/use-server-table';

type Props = {
  query: ReturnType<typeof useServerTable<AdminProduct>>;
  locale: Locale;
  failed: boolean;
  onRetry: () => void;
  busy: boolean;
  onDelete: (product: AdminProduct) => void;
  onAvailabilityChange: (product: AdminProduct, availability: boolean) => void;
};

const initialState = {
  pagination: { pageIndex: 0, pageSize: 10 },
  columnVisibility: { featured: false },
};

const emptyProducts: AdminProduct[] = [];

export function ProductTable({ query, locale, failed, onRetry, busy, onDelete, onAvailabilityChange }: Props) {
  const products = query.data?.items;
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const actionsLabel = common('actions');
  const money = useMemo(() => new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    numberingSystem: 'latn',
    style: 'currency', currency: 'JOD', minimumFractionDigits: 0, maximumFractionDigits: 3,
  }), [locale]);
  const columns = useMemo(
    () => productColumns({ t, actionsLabel, locale, money, loading: busy, onDelete, onAvailabilityChange }),
    [t, actionsLabel, locale, money, busy, onDelete, onAvailabilityChange],
  );
  const table = useDataTable({
    ...query.tableOptions,
    data: products ?? emptyProducts,
    columns,
    initialState,
    getRowId: (product) => product._id,
  });

  return (
    <>
      <ProductTableToolbar table={table} locale={locale} />
      <DataTable
        table={table}
        loading={query.loading}
        loadingLabel={t('loading')}
        previousLabel={common('previous')}
        nextLabel={common('next')}
        empty={failed ? (
          <AdminRetry message={t('loadFailed')} label={common('retry')} onRetry={onRetry} />
        ) : query.tableOptions.state.globalFilter || query.tableOptions.state.columnFilters.length ? (
          <p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">{t('noMatches')}</p>
        ) : (
          <div role="status" className="grid place-items-center rounded-2xl border border-dashed py-20 text-center">
            <Package className="mb-3 size-10 text-muted-foreground" />
            <h2 className="font-semibold">{t('emptyTitle')}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t('emptyDescription')}</p>
          </div>
        )}
      />
    </>
  );
}
