'use client';

import { useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AdminDeliveryCity } from '@/data/delivery';
import { toast } from '@/components/ui/toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useAdminResource } from '../use-admin-resource';
import { PendingLabel } from '../admin-status';
import { deleteCity, deliveryRequestCode, listCities } from './delivery-api';
import { CityTable } from './city-table';

export function DeliveryCityList() {
  const t = useTranslations('admin.delivery');
  const common = useTranslations('admin.common');
  const language = useLocale() === 'ar' ? 'ar' : 'en';
  const { result, retry, updateData } = useAdminResource(listCities);
  const [target, setTarget] = useState<AdminDeliveryCity | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const error = result && !result.data ? deliveryRequestCode(result.error, 'loadFailed') : undefined;

  async function confirmDelete() {
    if (!target || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await deleteCity(target._id);
      updateData((cities) => cities.filter((city) => city._id !== target._id));
      setTarget(null);
      toast.add({ type: 'success', title: t('deleted') });
    } catch {
      toast.add({ type: 'error', title: t('deleteFailed') });
    } finally { lock.current = false; setBusy(false); }
  }

  return (
    <section>
      <h1 className="mb-5 text-3xl font-semibold">{t('title')}</h1>
      <CityTable data={result?.data} error={error ? t.has(error) ? t(error) : t('loadFailed') : undefined}
        retry={retry} busy={busy} onDelete={setTarget} />
      <AlertDialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !busy) setTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('deleteTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('deleteConfirm', { name: target?.name[language] ?? '' })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={busy} variant="destructive" onClick={confirmDelete}>
              {busy ? <PendingLabel>{t('deleting')}</PendingLabel> : t('delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
