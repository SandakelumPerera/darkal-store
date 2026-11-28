import { useLocale, useTranslations } from 'next-intl';
import type { AdminOrder } from '@/data/admin-order';
import { OrderStatusBadge } from './order-status';

export function OrderHistory({ history }: { history: AdminOrder['statusHistory'] }) {
  const t = useTranslations('admin.orders');
  const locale = useLocale();
  return (
    <section className="space-y-4 rounded-2xl border bg-card p-5 sm:p-6" aria-label={t('history')}>
      <h2 className="text-xl font-semibold">{t('history')}</h2>
      <ol className="divide-y">
        {history.map((event, index) => <li key={index} className="space-y-3 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <time dateTime={event.at}>{new Intl.DateTimeFormat(locale, {
              numberingSystem: 'latn',
              dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Amman',
            }).format(new Date(event.at))}</time>
            <span className="text-muted-foreground">{t(`actors.${event.actor}`)}</span>
          </div>
          <dl className="flex flex-wrap gap-4 text-sm">
            <div><dt className="mb-1 text-muted-foreground">{t('orderStatus')}</dt><dd><OrderStatusBadge status={event.orderStatus} /></dd></div>
            <div><dt className="mb-1 text-muted-foreground">{t('paymentStatus')}</dt><dd><OrderStatusBadge status={event.paymentStatus} /></dd></div>
            <div><dt className="mb-1 text-muted-foreground">{t('fulfillmentStatus')}</dt><dd><OrderStatusBadge status={event.fulfillmentStatus} /></dd></div>
          </dl>
        </li>)}
      </ol>
    </section>
  );
}
