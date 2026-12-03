'use client';

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { adminOrderActions, orderActionTarget, type AdminOrder, type AdminOrderAction } from '@/data/admin-order';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { PendingLabel } from '../admin-status';
import { orderErrorCode, updateOrder } from './order-api';

export function OrderActions({ order, onUpdate, onConflict }: {
  order: AdminOrder; onUpdate: (order: AdminOrder) => void; onConflict: () => void;
}) {
  const t = useTranslations('admin.orders');
  const common = useTranslations('admin.common');
  const [target, setTarget] = useState<AdminOrderAction | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const available = adminOrderActions.filter((action) => orderActionTarget(order.orderStatus, action,
    order.fulfillmentStatus, order.snapshot.quotation.fulfillment.method));
  async function perform(action: AdminOrderAction) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      const updated = await updateOrder(order.reference, action, order.revision);
      onUpdate(updated);
      setTarget(null);
      toast.add({ type: 'success', title: t('updated') });
    } catch (error) {
      const code = orderErrorCode(error, 'updateFailed');
      toast.add({ type: 'error', title: t(t.has(code) ? code : 'updateFailed') });
      // A lost response may follow a committed write; reload rather than leave stale controls active.
      if (['conflict', 'invalidTransition', 'updateFailed', 'requestFailed'].includes(code)) {
        setTarget(null); onConflict();
      }
    } finally { lock.current = false; setBusy(false); }
  }
  return (
    <section className="space-y-3 rounded-2xl border bg-card p-5" aria-label={t('actions')}>
      <h2 className="font-semibold">{t('actions')}</h2>
      <p className="text-sm text-muted-foreground">{t('paymentIndependent')}</p>
      {!available.length && <p role="status" className="text-sm text-muted-foreground">{t('terminal')}</p>}
      <div className="flex flex-wrap gap-3">
        {available.map((action) => <Button key={action} disabled={busy}
          variant={action === 'CANCEL' ? 'destructive' : action === 'COMPLETE' ? 'outline' : 'default'}
          onClick={() => action === 'CANCEL' ? setTarget(action) : void perform(action)}>
          {busy ? <PendingLabel>{t('updating')}</PendingLabel> : t(`actionsLabels.${action}`)}
        </Button>)}
      </div>
      <AlertDialog open={Boolean(target)} onOpenChange={(open) => { if (!open && !busy) setTarget(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('cancelTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('cancelConfirm', { reference: order.reference })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{common('cancel')}</AlertDialogCancel>
            <AlertDialogAction variant="destructive" disabled={busy} onClick={() => target && void perform(target)}>
              {busy ? <PendingLabel>{t('updating')}</PendingLabel> : t('actionsLabels.CANCEL')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
