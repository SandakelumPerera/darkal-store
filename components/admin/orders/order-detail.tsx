'use client';

import { useCallback } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ArrowLeft } from 'lucide-react';
import { Link } from '@/utils/i18n/routing';
import { Button } from '@/components/ui/button';
import { OrderSummary } from '@/components/checkout/order-summary';
import { useAdminResource } from '../use-admin-resource';
import { AdminRetry, AdminStatus } from '../admin-status';
import { getOrder, orderErrorCode, ordersPath } from './order-api';
import { OrderInformation } from './order-information';
import { OrderLifecycle } from './order-timeline';
import { OrderActions } from './order-actions';
import { OrderNotificationStatus } from './order-notification-status';

export function OrderDetail({ reference }: { reference: string }) {
  const t = useTranslations('admin.orders');
  const common = useTranslations('admin.common');
  const locale = useLocale();
  const load = useCallback((signal: AbortSignal) => getOrder(reference, signal), [reference]);
  const { result, retry, updateData } = useAdminResource(load);
  const order = result?.data;
  const code = result && !order ? orderErrorCode(result.error) : null;
  return (
    <section className="space-y-5">
      <Button nativeButton={false} variant="ghost" render={<Link href={ordersPath} />}>
        <ArrowLeft className="rtl:rotate-180" />{t('back')}
      </Button>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div><h1 className="text-2xl font-semibold">{t('details')}</h1>
          <p className="mt-2 break-all font-mono text-sm"><bdi>{reference}</bdi></p>
          {order && <p className="mt-2 text-sm text-muted-foreground">{new Intl.DateTimeFormat(locale, {
            numberingSystem: 'latn',
            dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Amman',
          }).format(new Date(order.createdAt))}</p>}
        </div>
        <Button variant="outline" onClick={retry}>{t('refresh')}</Button>
      </header>
      {!order ? code
        ? <AdminRetry message={t(t.has(code) ? code : 'loadFailed')} label={common('retry')} onRetry={retry} />
        : <AdminStatus kind="loading">{t('loading')}</AdminStatus>
        : <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="min-w-0 space-y-5">
            <OrderLifecycle order={order} />
            <OrderInformation order={order} />
            <OrderNotificationStatus key={order.revision} reference={reference} />
            <OrderActions order={order} onUpdate={(updated) => updateData(() => updated)} onConflict={retry} />
          </div>
          <aside className="min-w-0"><OrderSummary quotation={order.snapshot.quotation} /></aside>
        </div>}
    </section>
  );
}
