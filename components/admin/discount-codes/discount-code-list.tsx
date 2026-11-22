'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { toast } from '@/components/ui/toast';
import type { AdminDiscountCode } from '@/data/discount-code';
import { PendingLabel } from '../admin-status';
import { deleteDiscountCode, discountRequestCode, listDiscountCodes } from './discount-code-api';
import { DiscountCodeTable } from './discount-code-table';
import { useAdminResource } from '../use-admin-resource';

export function DiscountCodeList() {
  const t = useTranslations('admin.discount.codes');
  const common = useTranslations('admin.common');
  const { result, retry, updateData } = useAdminResource(listDiscountCodes);
  const [target, setTarget] = useState<AdminDiscountCode | null>(null);
  const [deleting, setDeleting] = useState(false);
  const deletingLock = useRef(false);
  const errorCode = result && !result.data && discountRequestCode(result.error, 'loadFailed');
  const error = errorCode ? t.has(errorCode) ? t(errorCode) : t('loadFailed') : undefined;

  async function confirmDelete() {
    if (!target || deletingLock.current) return;
    deletingLock.current = true;
    setDeleting(true);
    try {
      await deleteDiscountCode(target._id);
      updateData((entries) => entries.filter((entry) => entry._id !== target._id));
      setTarget(null);
      toast.add({ type: 'success', title: t('deleted') });
    } catch {
      toast.add({ type: 'error', title: t('deleteFailed') });
    } finally {
      deletingLock.current = false;
      setDeleting(false);
    }
  }

  return (
    <section>
      <h1 className="mb-5 text-3xl font-semibold">{t('title')}</h1>
      <DiscountCodeTable data={result?.data} error={error} onRetry={retry} busy={deleting} onDelete={setTarget} />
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
