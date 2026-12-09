'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { ManagedCategory } from '@/data/category';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { categoryColumns } from './category-columns';

type Props = { categories: ManagedCategory[]; busy: boolean; onDelete: (category: ManagedCategory) => void };

export function CategoryTable({ categories, busy, onDelete }: Props) {
  const t = useTranslations('admin.categories');
  const common = useTranslations('admin.common');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const actionsLabel = common('actions');
  const columns = useMemo(() => categoryColumns({ t, actionsLabel, locale, busy, onDelete }), [t, actionsLabel, locale, busy, onDelete]);
  const table = useDataTable({
    data: categories,
    columns,
    getRowId: category => category._id,
    initialState: { sorting: [{ id: locale === 'ar' ? 'nameAr' : 'nameEn', desc: false }] },
    autoResetPageIndex: false,
  });
  return <DataTable table={table} previousLabel={common('previous')} nextLabel={common('next')}
    empty={<p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">{t('empty')}</p>} />;
}
