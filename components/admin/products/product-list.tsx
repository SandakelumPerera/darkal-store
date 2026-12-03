'use client';

import { useCallback, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { PendingLabel } from '../admin-status';
import { toast } from '@/components/ui/toast';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import type { AdminProduct } from '@/data/admin-product';
import type { Locale } from '@/utils/i18n/routing';
import { ProductTable } from './product-table';
import { useAdminProducts } from './admin-products-provider';
import { deleteProduct, setProductAvailability } from './product-api';
import { useServerTable } from '../data-table/use-server-table';

export function ProductList() {
  const t = useTranslations('admin.product');
  const common = useTranslations('admin.common');
  const locale = useLocale() as Locale;
  const { view, setView, updateProducts } = useAdminProducts();
  const query = useServerTable<AdminProduct>('/api/admin/products', view, setView, locale);
  const retry = query.retry;
  const [busy, setBusy] = useState(false);
  const mutationPending = useRef(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);

  async function confirmDelete() {
    if (!deleteTarget || mutationPending.current) return;
    mutationPending.current = true;
    setBusy(true);
    try {
      await deleteProduct(deleteTarget._id);
      updateProducts((current) => current.filter((item) => item._id !== deleteTarget._id));
      retry();
      setDeleteTarget(null);
      toast.add({ type: 'success', title: t('deleteSuccess') });
    } catch (caught) {
      toast.add({
        type: 'error',
        title: t('deleteFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      mutationPending.current = false;
      setBusy(false);
    }
  }

  const updateAvailability = useCallback(async (product: AdminProduct, availability: boolean) => {
    if (mutationPending.current) return;
    mutationPending.current = true;
    setBusy(true);
    try {
      const { product: updated } = await setProductAvailability(product._id, availability);
      if (!updated) throw new Error(t('availabilityUpdateFailed'));
      updateProducts((current) => current.map((item) => item._id === product._id ? updated : item));
      retry();
      toast.add({ type: 'success', title: t('availabilityUpdateSuccess') });
    } catch (caught) {
      toast.add({
        type: 'error',
        title: t('availabilityUpdateFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      mutationPending.current = false;
      setBusy(false);
    }
  }, [updateProducts, t, retry]);

  return (
    <section>
      <header className="mb-5">
        <h1 className="text-3xl font-semibold">{t('products')}</h1>
        {query.data && <p className="mt-1 text-sm text-muted-foreground">{t('productCount', { count: query.data.total })}</p>}
      </header>
      <ProductTable
        query={query}
        locale={locale}
        failed={Boolean(query.error)}
        onRetry={retry}
        busy={busy}
        onDelete={setDeleteTarget}
        onAvailabilityChange={updateAvailability}
      />
      <AlertDialog open={deleteTarget !== null} onOpenChange={(open) => { if (!open && !busy) setDeleteTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteConfirm', { sku: deleteTarget?.sku ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={busy}
              onClick={confirmDelete}
            >
              {busy ? <PendingLabel>{t('deleting')}</PendingLabel> : t('deleteAction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
