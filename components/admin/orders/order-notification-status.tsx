'use client';

import { useCallback } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { useAdminResource } from '../use-admin-resource';
import { getOrderNotifications } from './order-api';

export function OrderNotificationStatus({ reference }: { reference: string }) {
  const t = useTranslations('admin.orders');
  const load = useCallback((signal: AbortSignal) => getOrderNotifications(reference, signal), [reference]);
  const { result, retry } = useAdminResource(load);
  const rows = result?.data;
  return <section className="rounded-2xl border bg-card p-5 sm:p-6" aria-label={t('notifications')}>
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">{t('notifications')}</h2>
      <Button variant="outline" size="sm" onClick={retry}>{t('refresh')}</Button>
    </div>
    {!result ? <p role="status">{t('notificationsLoading')}</p>
      : !rows ? <p role="alert">{t('notificationsFailed')}</p>
        : !rows.length ? <p>{t('notificationsEmpty')}</p>
          : <ul className="grid gap-2 text-sm">{rows.map(row =>
            <li key={row.key} className="rounded-md border p-3">
              <p>{t(`notificationEvents.${row.event}`)} · {t(`notificationChannels.${row.channel}`)} · {t(`notificationRecipients.${row.recipientType}`)}</p>
              <p className="text-muted-foreground">{t(`notificationStates.${row.status}`)} · {t('notificationAttempts', { count: row.attempts })}</p>
              {row.lastFailure && row.status === 'failed' && <p className="break-words text-destructive">{row.lastFailure}</p>}
            </li>)}</ul>}
  </section>;
}
