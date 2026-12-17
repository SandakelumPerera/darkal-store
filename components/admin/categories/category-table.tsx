'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Search } from 'lucide-react';
import type { ManagedCategory } from '@/data/category';
import { Input } from '@/components/ui/input';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { categoryColumns } from './category-columns';

type Props = { categories: ManagedCategory[]; busy: boolean; onDelete: (category: ManagedCategory) => void };

export function CategoryTable({ categories, busy, onDelete }: Props) {
  const t = useTranslations('admin.categories');
  const common = useTranslations('admin.common');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [search, setSearch] = useState('');
  const [enabledFilter, setEnabledFilter] = useState('');
  const filteredCategories = useMemo(() => {
    const query = search.trim().toLocaleLowerCase(locale);
    return categories.filter(category =>
      (!query || [category.name.en, category.name.ar, category.code].some(value => value.toLocaleLowerCase(locale).includes(query)))
      && (enabledFilter === '' || category.enabled === (enabledFilter === 'enabled')));
  }, [categories, search, enabledFilter, locale]);
  const actionsLabel = common('actions');
  const columns = useMemo(() => categoryColumns({ t, actionsLabel, locale, busy, onDelete }), [t, actionsLabel, locale, busy, onDelete]);
  const table = useDataTable({
    data: filteredCategories,
    columns,
    getRowId: category => category._id,
    initialState: { sorting: [{ id: locale === 'ar' ? 'nameAr' : 'nameEn', desc: false }] },
    autoResetPageIndex: false,
  });
  return <>
    <div className="mb-4 flex flex-wrap gap-3">
      <div className="relative min-w-48 flex-1">
        <Search aria-hidden className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input value={search} onChange={event => { setSearch(event.target.value); table.setPageIndex(0); }} aria-label={t('search')}
          placeholder={t('search')} className="ps-9" />
      </div>
      <select aria-label={t('statusFilter')} value={enabledFilter} onChange={event => { setEnabledFilter(event.target.value); table.setPageIndex(0); }}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm">
        <option value="">{t('allCategories')}</option>
        <option value="enabled">{t('enabled')}</option>
        <option value="disabled">{t('disabled')}</option>
      </select>
    </div>
    <DataTable table={table} previousLabel={common('previous')} nextLabel={common('next')}
    empty={<p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">{t('empty')}</p>} />
  </>;
}
