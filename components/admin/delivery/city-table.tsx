'use client';

import { useMemo } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Pencil, Plus, Settings, Trash2 } from 'lucide-react';
import type { AdminDeliveryCity } from '@/data/delivery';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Link } from '@/utils/i18n/routing';
import { formatPrice } from '@/utils/money';
import { AdminRetry } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import { useDataTable, type DataTableColumn } from '../data-table/use-data-table';
import { DataTableActionsSkeleton } from '../data-table/data-table-skeleton';
import { deliveryPath } from './delivery-api';

const empty: AdminDeliveryCity[] = [];
type Props = {
  data?: AdminDeliveryCity[];
  error?: string;
  retry: () => void;
  busy: boolean;
  onDelete: (entry: AdminDeliveryCity) => void;
};

export function CityTable({ data, error, retry, busy, onDelete }: Props) {
  const t = useTranslations('admin.delivery');
  const common = useTranslations('admin.common');
  const locale = useLocale();
  const columns = useMemo((): DataTableColumn<AdminDeliveryCity>[] => [
    { accessorKey: 'identifier', header: t('identifier'), cell: ({ row }) => <bdi>{row.original.identifier}</bdi> },
    ...(['en', 'ar'] as const).map((language): DataTableColumn<AdminDeliveryCity> => ({
      id: `name-${language}`, accessorFn: (city) => city.name[language],
      header: t(language === 'en' ? 'nameEn' : 'nameAr'),
      cell: ({ row }) => <span dir={language === 'ar' ? 'rtl' : 'ltr'}>{row.original.name[language]}</span>,
    })),
    { accessorKey: 'feeFils', header: t('fee'), meta: { skeleton: <Skeleton className="h-4 w-16" /> },
      cell: ({ row }) => formatPrice(row.original.feeFils, locale) },
    { accessorKey: 'isActive', header: t('status'), filterFn: 'equals',
      cell: ({ row }) => <span className={row.original.isActive ? 'text-brand-readable' : 'text-muted-foreground'}>
        {t(row.original.isActive ? 'active' : 'inactive')}
      </span> },
    { id: 'actions', header: common('actions'), meta: { align: 'end', skeleton: <DataTableActionsSkeleton /> },
      cell: ({ row }) => (
        <div className="flex justify-end gap-1">
          <Button size="sm" variant="ghost" nativeButton={false} aria-label={t('editCity', { name: row.original.name[locale === 'ar' ? 'ar' : 'en'] })}
            render={<Link href={`${deliveryPath}/${row.original._id}/edit`} />}><Pencil /></Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => onDelete(row.original)}
            aria-label={t('deleteCity', { name: row.original.name[locale === 'ar' ? 'ar' : 'en'] })}><Trash2 className="text-destructive" /></Button>
        </div>
      ) },
  ], [t, common, locale, busy, onDelete]);
  const table = useDataTable({
    data: data ?? empty, columns, getRowId: (entry) => entry._id,
    globalFilterFn: (row, _id, value: unknown) => [row.original.identifier, ...Object.values(row.original.name)]
      .some((text) => text.toLowerCase().includes(String(value).trim().toLowerCase())),
  });
  const status = table.getColumn('isActive');
  const active = status?.getFilterValue();
  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3">
        <Input className="min-w-40 flex-1" aria-label={t('search')} placeholder={t('search')}
          value={table.state.globalFilter ?? ''} onChange={(event) => table.setGlobalFilter(event.target.value)} />
        <select aria-label={t('status')} className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={active === undefined ? '' : active ? 'active' : 'inactive'}
          onChange={(event) => status?.setFilterValue(event.target.value ? event.target.value === 'active' : undefined)}>
          <option value="">{t('allStatuses')}</option><option value="active">{t('active')}</option><option value="inactive">{t('inactive')}</option>
        </select>
        <Button nativeButton={false} render={<Link href={`${deliveryPath}/new`} />}><Plus />{t('create')}</Button>
        <Button variant="outline" nativeButton={false} render={<Link href={`${deliveryPath}/settings`} />}><Settings />{t('settings')}</Button>
      </div>
      <DataTable table={table} previousLabel={common('previous')} nextLabel={common('next')}
        loading={!data && !error} loadingLabel={t('loading')}
        empty={error ? <AdminRetry message={error} label={common('retry')} onRetry={retry} />
          : <p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">{t(data?.length ? 'noMatches' : 'empty')}</p>} />
    </>
  );
}
