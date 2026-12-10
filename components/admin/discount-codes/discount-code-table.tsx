'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Plus, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Link } from '@/utils/i18n/routing';
import type { AdminDiscountCode } from '@/data/discount-code';
import { AdminRetry } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { discountCodesPath } from './discount-code-api';
import { discountCodeColumns } from './discount-code-columns';

type Props = {
  data?: AdminDiscountCode[];
  error?: string;
  onRetry: () => void;
  busy: boolean;
  onDelete: (entry: AdminDiscountCode) => void;
};

const emptyCodes: AdminDiscountCode[] = [];
const filterClass = 'h-9 rounded-md border border-input bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring';

export function DiscountCodeTable({ data, error, onRetry, busy, onDelete }: Props) {
  const t = useTranslations('admin.discount.codes');
  const discount = useTranslations('admin.discount');
  const common = useTranslations('admin.common');
  const locale = useLocale();
  const [now] = useState(Date.now);
  const orderedCodes = useMemo(() => [...(data ?? emptyCodes)].sort((a, b) => {
    const aCurrent = a.isActive && Date.parse(a.expiresAt) > now && (!a.startsAt || Date.parse(a.startsAt) <= now);
    const bCurrent = b.isActive && Date.parse(b.expiresAt) > now && (!b.startsAt || Date.parse(b.startsAt) <= now);
    return Number(bCurrent) - Number(aCurrent)
      || Date.parse(a.expiresAt) - Date.parse(b.expiresAt)
      || a.code.localeCompare(b.code);
  }), [data, now]);
  const actionsLabel = common('actions');
  const expiryLabel = discount('expiresAt');
  const columns = useMemo(
    () => discountCodeColumns({ t, actionsLabel, expiryLabel, locale, now, busy, onDelete }),
    [t, actionsLabel, expiryLabel, locale, now, busy, onDelete],
  );
  const table = useDataTable({
    data: orderedCodes,
    columns,
    initialState: { columnVisibility: { type: false, isActive: false } },
    getRowId: (entry) => entry._id,
    getColumnCanGlobalFilter: (column) => column.id === 'code',
    globalFilterFn: (row, _id, value: unknown) => row.original.code.toUpperCase().includes(String(value).trim().toUpperCase()),
    autoResetPageIndex: false,
  });
  const type = table.getColumn('type');
  const status = table.getColumn('isActive');
  const selectedStatus = status?.getFilterValue();

  return (
    <>
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={table.state.globalFilter ?? ''} onChange={(event) => table.setGlobalFilter(event.target.value)}
            aria-label={t('search')} placeholder={t('search')} className="ps-9" />
        </div>
        <select aria-label={t('type')} className={filterClass} value={String(type?.getFilterValue() ?? '')}
          onChange={(event) => type?.setFilterValue(event.target.value || undefined)}>
          <option value="">{t('allTypes')}</option>
          <option value="percentage">{t('percentage')}</option>
          <option value="fixed">{t('fixed')}</option>
        </select>
        <select aria-label={t('status')} className={filterClass}
          value={String(selectedStatus ?? '')}
          onChange={(event) => status?.setFilterValue(event.target.value || undefined)}>
          <option value="">{t('allStatuses')}</option>
          <option value="active">{t('active')}</option>
          <option value="inactive">{t('inactive')}</option>
          <option value="expired">{t('expired')}</option>
        </select>
        <Button className="bg-brand hover:bg-brand-hover" nativeButton={false} render={<Link href={`${discountCodesPath}/new`} />}>
          <Plus /> {t('create')}
        </Button>
      </div>
      <DataTable table={table} previousLabel={common('previous')} nextLabel={common('next')}
        rowClassName={() => ''}
        cellClassName={(entry, columnId) => (Date.parse(entry.expiresAt) <= now || !entry.isActive) && columnId !== 'code' && columnId !== 'actions'
          ? 'line-through' : undefined}
        loading={!data && !error} loadingLabel={t('loading')}
        empty={error ? <AdminRetry message={error} label={common('retry')} onRetry={onRetry} />
          : <p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">
            {t(data?.length ? 'noMatches' : 'empty')}
          </p>} />
    </>
  );
}
