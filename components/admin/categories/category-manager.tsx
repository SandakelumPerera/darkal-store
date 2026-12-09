'use client';
import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import type { ManagedCategory } from '@/data/category';
import { useAdminCategories } from '@/components/shared/category-provider';
import { Button } from '@/components/ui/button';
import { Plus } from 'lucide-react';
import { Link } from '@/utils/i18n/routing';
import { AdminRequestError, adminRequest } from '@/components/admin/admin-api';
import { toast } from '@/components/ui/toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { PendingLabel } from '../admin-status';
import { CategoryTable } from './category-table';

export function CategoryManager() {
  const categories = useAdminCategories();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ManagedCategory | null>(null);
  const [productCount, setProductCount] = useState<number>();
  const mutationPending = useRef(false);
  const t = useTranslations('admin.categories');
  const router = useRouter();
  async function confirmDelete() {
    if (!deleteTarget || mutationPending.current) return;
    mutationPending.current = true;
    setBusy(true); setError('');
    try {
      await adminRequest(`/api/admin/categories/${deleteTarget._id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      toast.add({ type: 'success', title: t('deleted') });
      router.refresh();
    } catch (error) {
      const count = error instanceof AdminRequestError ? error.details?.productCount : undefined;
      if (error instanceof AdminRequestError && error.code === 'referenced' && typeof count === 'number') {
        setProductCount(count);
        return;
      }
      const code = error instanceof Error ? error.message : 'saveFailed';
      setError(code);
      toast.add({ type: 'error', title: t.has(code) ? t(code) : t('saveFailed') });
    } finally { mutationPending.current = false; setBusy(false); }
  }
  return <section className="flex flex-col gap-5">
    <header className="flex items-center justify-between gap-3"><h1 className="text-3xl font-semibold">{t('title')}</h1><Button nativeButton={false} render={<Link href="/admin/categories/new" />}><Plus data-icon="inline-start" />{t('add')}</Button></header>
    <p className="text-sm text-muted-foreground">{t('help')}</p>
    {error && <p role="alert">{t.has(error) ? t(error) : t('saveFailed')}</p>}
    <CategoryTable categories={categories} busy={busy} onDelete={category => { setProductCount(undefined); setDeleteTarget(category); }} />
    <AlertDialog open={deleteTarget !== null} onOpenChange={open => { if (!open && !busy) setDeleteTarget(null); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
          <AlertDialogDescription aria-live="polite">
            {productCount === undefined ? t('deleteWarning') : t('referenced', { count: productCount })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{t('cancel')}</AlertDialogCancel>
          {productCount === undefined && <AlertDialogAction variant="destructive" className="bg-destructive text-white hover:bg-destructive/90" disabled={busy} onClick={confirmDelete}>
            {busy ? <PendingLabel>{t('deleting')}</PendingLabel> : t('delete')}
          </AlertDialogAction>}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}

