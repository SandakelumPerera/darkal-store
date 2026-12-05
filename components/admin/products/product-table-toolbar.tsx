import { useTranslations } from 'next-intl';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAdminCategories } from '@/components/shared/category-provider';
import type { AdminProduct } from '@/data/admin-product';
import { Link, type Locale } from '@/utils/i18n/routing';
import type { DataTableInstance } from '../data-table/use-data-table';

export function ProductTableToolbar({ table, locale }: {
  table: DataTableInstance<AdminProduct>;
  locale: Locale;
}) {
  const adminCategories = useAdminCategories();
  const t = useTranslations('admin.product');
  const category = table.getColumn('category');
  const featured = table.getColumn('featured');
  const availability = table.getColumn('availability');

  return (
    <div className="mb-5 flex flex-wrap gap-3">
      <div className="relative min-w-56 flex-1">
        <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={table.state.globalFilter ?? ''}
          onChange={(event) => table.setGlobalFilter(event.target.value)}
          className="ps-9"
          aria-label={t('searchPlaceholder')}
          placeholder={t('searchPlaceholder')}
        />
      </div>
      <select
        value={String(category?.getFilterValue() ?? '')}
        onChange={(event) => category?.setFilterValue(event.target.value || undefined)}
        aria-label={t('filterByCategory')}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <option value="">{t('allCategories')}</option>
        {adminCategories.map(({ slug, name }) => <option key={slug} value={name.en}>{name[locale]}</option>)}
      </select>
      <label className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm">
        <input
          type="checkbox"
          checked={featured?.getFilterValue() === true}
          onChange={(event) => featured?.setFilterValue(event.target.checked ? true : undefined)}
          className="size-4 accent-primary"
        />
        {t('featuredOnly')}
      </label>
      <label className="flex h-9 items-center gap-2 rounded-md border px-3 text-sm">
        <input
          type="checkbox"
          checked={availability?.getFilterValue() === false}
          onChange={(event) => availability?.setFilterValue(event.target.checked ? false : undefined)}
          className="size-4 accent-primary"
        />
        {t('unavailableOnly')}
      </label>
      <Button nativeButton={false} render={<Link href="/admin/products/new" />} className="bg-brand hover:bg-brand-hover"><Plus /> {t('addProduct')}</Button>
    </div>
  );
}
