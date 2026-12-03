import { useLocale, useTranslations } from 'next-intl';
import type { AdminOrder } from '@/data/admin-order';
import { OrderStatusBadge } from './order-status';
import { formatPrice } from '@/utils/money';

export function OrderInformation({ order }: { order: AdminOrder }) {
  const t = useTranslations('admin.orders');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const { customer, deliveryAddress, notes, quotation } = order.snapshot;
  const fulfillment = quotation.fulfillment;
  return (
    <section className="space-y-6 rounded-2xl border bg-card p-5 sm:p-6" aria-label={t('customer')}>
      <h2 className="text-xl font-semibold">{t('customer')}</h2>
      <dl className="grid gap-4 text-sm sm:grid-cols-2">
        <div><dt className="mb-1 text-muted-foreground">{t('customer')}</dt><dd>{customer.firstName} {customer.lastName}</dd></div>
        <div><dt className="mb-1 text-muted-foreground">{t('email')}</dt><dd className="break-all"><bdi>{customer.email}</bdi></dd></div>
        <div><dt className="mb-1 text-muted-foreground">{t('mobile')}</dt><dd><bdi>{customer.mobile}</bdi></dd></div>
      </dl>
      <div className="space-y-2 border-t pt-5">
        <h3 className="font-semibold">{t('fulfillment')}: {t(fulfillment.method)}</h3>
        {fulfillment.method === 'DELIVERY' ? <>
          <p>{fulfillment.city.name[locale]}</p>
          <p>{deliveryAddress?.streetAddress}, {deliveryAddress?.building}</p>
          {deliveryAddress?.apartment && <p>{t('apartment')}: {deliveryAddress.apartment}</p>}
          {deliveryAddress?.landmark && <p>{t('landmark')}: {deliveryAddress.landmark}</p>}
        </> : <>
          <p>{fulfillment.pickupLocation.name[locale]}</p>
          <p className="whitespace-pre-line">{fulfillment.pickupLocation.address[locale]}</p>
          <p className="whitespace-pre-line text-muted-foreground">{fulfillment.pickupLocation.instructions[locale]}</p>
        </>}
        <p className="text-sm text-muted-foreground">{t('deliveryFee')}: {formatPrice(fulfillment.deliveryFeeFils, locale)}</p>
        <p className="text-sm">{t('fulfillmentStatus')}: <OrderStatusBadge status={order.fulfillmentStatus} /></p>
      </div>
      <div className="space-y-2 border-t pt-5"><h3 className="font-semibold">{t('payment')}</h3>
        <p>{t('cod')}</p><p className="text-sm">{t('paymentStatus')}: <OrderStatusBadge status={order.paymentStatus} /></p>
      </div>
      <div className="space-y-2 border-t pt-5"><h3 className="font-semibold">{t('notes')}</h3>
        <p className="whitespace-pre-line break-words text-sm">{notes || t('noNotes')}</p>
      </div>
    </section>
  );
}
