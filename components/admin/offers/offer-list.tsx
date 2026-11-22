'use client';

import { useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Plus, Search } from 'lucide-react';
import { offerStatuses, type AdminBundleOffer } from '@/data/bundle-offer';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/toast';
import { Link, type Locale } from '@/utils/i18n/routing';
import { AdminRetry, AdminStatus, PendingLabel } from '../admin-status';
import { DataTable } from '../data-table/data-table';
import { useDataTable } from '../data-table/use-data-table';
import { useAdminResource } from '../use-admin-resource';
import { deleteOffer, loadOffers, offerRequestCode, offersPath } from './offer-api';
import { offerColumns } from './offer-columns';

const emptyOffers: AdminBundleOffer[] = [];

export function OfferList() {
  const t = useTranslations('admin.offers');
  const common = useTranslations('admin.common');
  const locale = useLocale() as Locale;
  const [now] = useState(Date.now);
  const { result, retry, updateData } = useAdminResource(loadOffers);
  const [target, setTarget] = useState<AdminBundleOffer | null>(null);
  const [deleting, setDeleting] = useState(false);
  const lock = useRef(false);
  const data = result?.data ?? emptyOffers;
  const error = result && !result.data ? offerRequestCode(result.error, 'loadFailed') : undefined;

  const actions = common('actions');
  const columns = useMemo(
    () => offerColumns({ t, actions, locale, now, busy: deleting, onDelete: setTarget }),
    [t, actions, locale, now, deleting],
  );
  const table = useDataTable({
    data, columns, getRowId: (offer) => offer._id,
    getColumnCanGlobalFilter: (column) => column.id === 'code',
    globalFilterFn: (row, _id, value: unknown) => {
      const query = String(value).trim().toLocaleLowerCase(locale);
      return [row.original.code, row.original.title.en, row.original.title.ar]
        .some((text) => text.toLocaleLowerCase(locale).includes(query));
    },
    autoResetPageIndex: false,
  });
  const status = table.getColumn('status');

  async function confirmDelete() {
    if (!target || lock.current) return;
    lock.current = true;
    setDeleting(true);
    try {
      await deleteOffer(target._id);
      updateData((offers) => offers.filter((offer) => offer._id !== target._id));
      setTarget(null);
      toast.add({ type: 'success', title: t('deleted') });
    } catch (error) {
      const code = offerRequestCode(error, 'deleteFailed');
      toast.add({ type: 'error', title: t.has(code) ? t(code) : t('deleteFailed') });
    } finally {
      lock.current = false;
      setDeleting(false);
    }
  }

  return (
    <section>
      <h1 className="mb-5 text-3xl font-semibold">{t('offers')}</h1>
      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-48 flex-1">
          <Search className="absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input aria-label={t('search')} placeholder={t('search')} className="ps-9" value={table.state.globalFilter ?? ''}
            onChange={(event) => table.setGlobalFilter(event.target.value)} />
        </div>
        <select aria-label={t('status')} className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={String(status?.getFilterValue() ?? '')} onChange={(event) => status?.setFilterValue(event.target.value || undefined)}>
          <option value="">{t('allStatuses')}</option>
          {offerStatuses.map((value) => <option key={value} value={value}>{t(value)}</option>)}
        </select>
        <Button className="bg-brand hover:bg-brand-hover" nativeButton={false} render={<Link href={`${offersPath}/new`} />}>
          <Plus /> {t('create')}
        </Button>
      </div>
      <DataTable table={table} previousLabel={common('previous')} nextLabel={common('next')}
        empty={error ? <AdminRetry message={t.has(error) ? t(error) : t('loadFailed')} label={common('retry')} onRetry={retry} />
          : !result ? <AdminStatus kind="loading">{t('loading')}</AdminStatus>
          : <p role="status" className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground">{t(data.length ? 'noMatches' : 'empty')}</p>} />
      <AlertDialog open={target !== null} onOpenChange={(open) => { if (!open && !deleting) setTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteConfirm', { code: target?.code ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={deleting} onClick={confirmDelete}
              className="bg-destructive text-white hover:bg-destructive/90">
              {deleting ? <PendingLabel>{t('deleting')}</PendingLabel> : t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
