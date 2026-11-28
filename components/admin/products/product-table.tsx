'use client';

import { useMemo } from 'react';
import { functionalUpdate } from '@tanstack/react-table';
import { useTranslations } from 'next-intl';
import { Package } from 'lucide-react';
import type { AdminProduct } from '@/data/admin-product';
import type { Locale } from '@/utils/i18n/routing';
import { AdminRetry } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { matchesProductSearch, productColumns } from './product-columns';
import { ProductTableToolbar } from './product-table-toolbar';
import { useAdminProducts } from './admin-products-provider';

type Props = {
  products: AdminProduct[] | null;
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

export function ProductTable({ products, locale, failed, onRetry, busy, onDelete, onAvailabilityChange }: Props) {
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const actionsLabel = common('actions');
  const { view, setView } = useAdminProducts();
  const money = useMemo(() => new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
    numberingSystem: 'latn',
    style: 'currency', currency: 'JOD', minimumFractionDigits: 0, maximumFractionDigits: 3,
  }), [locale]);
  const columns = useMemo(
    () => productColumns({ t, actionsLabel, locale, money, loading: busy, onDelete, onAvailabilityChange }),
    [t, actionsLabel, locale, money, busy, onDelete, onAvailabilityChange],
  );
  const table = useDataTable({
    data: products ?? emptyProducts,
    columns,
    initialState,
    state: { globalFilter: view.search, columnFilters: view.filters, sorting: view.sorting },
    onGlobalFilterChange: (update) => setView((current) => ({ ...current, search: String(functionalUpdate(update, current.search) ?? '') })),
    onColumnFiltersChange: (update) => setView((current) => ({ ...current, filters: functionalUpdate(update, current.filters) })),
    onSortingChange: (update) => setView((current) => ({ ...current, sorting: functionalUpdate(update, current.sorting) })),
    autoResetPageIndex: false,
    getRowId: (product) => product._id,
    getColumnCanGlobalFilter: (column) => column.id === 'product',
    globalFilterFn: (row, _columnId, value: unknown) => (
      matchesProductSearch(row.original, String(value).trim().toLocaleLowerCase(locale), locale)
    ),
  });

  return (
    <>
      <ProductTableToolbar table={table} locale={locale} />
      <DataTable
        table={table}
        loading={products === null && !failed}
        loadingLabel={t('loading')}
        previousLabel={common('previous')}
        nextLabel={common('next')}
        empty={failed ? (
          <AdminRetry message={t('loadFailed')} label={common('retry')} onRetry={onRetry} />
        ) : products && products.length > 0 ? (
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
