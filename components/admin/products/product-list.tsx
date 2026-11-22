'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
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

const emptyProducts: AdminProduct[] = [];

export function ProductList() {
  const t = useTranslations('admin');
  const locale = useLocale() as Locale;
  const { products, loadProducts, loadError, updateProducts } = useAdminProducts();
  const [busy, setBusy] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AdminProduct | null>(null);
  const loading = products === null && loadError === null;

  useEffect(() => { loadProducts(); }, [loadProducts]);
  useEffect(() => {
    if (loadError) toast.add({ type: 'error', title: t('loadFailed'), description: loadError.message });
  }, [loadError, t]);

  async function confirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    try {
      await deleteProduct(deleteTarget._id);
      updateProducts((current) => current.filter((item) => item._id !== deleteTarget._id));
      setDeleteTarget(null);
      toast.add({ type: 'success', title: t('deleteSuccess') });
    } catch (caught) {
      toast.add({
        type: 'error',
        title: t('deleteFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  const updateAvailability = useCallback(async (product: AdminProduct, availability: boolean) => {
    setBusy(true);
    try {
      const { product: updated } = await setProductAvailability(product._id, availability);
      if (!updated) throw new Error(t('availabilityUpdateFailed'));
      updateProducts((current) => current.map((item) => item._id === product._id ? updated : item));
    } catch (caught) {
      toast.add({
        type: 'error',
        title: t('availabilityUpdateFailed'),
        description: caught instanceof Error ? caught.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }, [updateProducts, t]);

  return (
    <section>
      <header className="mb-5">
        <h1 className="text-3xl font-semibold">{t('products')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('productCount', { count: products?.length ?? 0 })}</p>
      </header>
      <ProductTable
        products={products ?? emptyProducts}
        locale={locale}
        loading={loading || busy}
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
            <AlertDialogCancel disabled={busy}>{t('cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="bg-destructive text-white hover:bg-destructive/90"
              disabled={busy}
              onClick={confirmDelete}
            >
              {t('deleteTitle')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
