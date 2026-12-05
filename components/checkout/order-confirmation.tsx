'use client';

import { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, PackageCheck } from 'lucide-react';
import { CheckoutRequestError, fetchGuestOrder } from '@/lib/checkout-api';
import { forgetConfirmedReceipt } from '@/lib/checkout-receipt';
import type { GuestOrder } from '@/lib/checkout-validation';
import { Link } from '@/utils/i18n/routing';
import { Button } from '@/components/ui/button';
import { CheckoutLoading } from './checkout-status';
import { OrderSummary } from './order-summary';

export function OrderConfirmation({ reference }: { reference: string }) {
  const t = useTranslations('Checkout');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const [result, setResult] = useState<{ reference: string; order?: GuestOrder; error?: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void fetchGuestOrder(reference, controller.signal).then((order) => {
      if (controller.signal.aborted) return;
      forgetConfirmedReceipt(order.reference);
      setResult({ reference, order });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setResult({ reference, error: error instanceof CheckoutRequestError
        && [401, 404].includes(error.status) ? 'privateConfirmation' : 'confirmationUnavailable' });
    });
    return () => controller.abort();
  }, [reference, attempt]);
  if (!result || result.reference !== reference) return <CheckoutLoading />;
  if (!result.order) return (
    <section role="alert" className="space-y-5 rounded-2xl border bg-card p-6">
      <h1 className="text-2xl font-semibold">{t('confirmationTitle')}</h1>
      <p>{t(`errors.${result.error}`)}</p>
      <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>{t('retry')}</Button>
      <Link href="/products" className="block text-brand-readable underline">{t('continue')}</Link>
    </section>
  );
  const { snapshot, orderStatus, paymentStatus } = result.order;
  const fulfillment = snapshot.quotation.fulfillment;
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <CheckCircle2 aria-hidden className="size-12 text-emerald-700 dark:text-emerald-300" />
        <h1 className="text-3xl font-bold">{t('confirmationTitle')}</h1>
        <p>{t('confirmationDescription')}</p>
        <p className="text-sm">{t('reference')}: <bdi className="font-mono font-semibold">{reference}</bdi></p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <section className="space-y-6 rounded-2xl border bg-card p-5 sm:p-7" aria-label={t('orderDetails')}>
          <h2 className="flex items-center gap-3 text-xl font-semibold"><PackageCheck aria-hidden className="size-5" />{t('orderDetails')}</h2>
          <dl className="space-y-3 text-sm">
            <div><dt className="text-muted-foreground">{t('orderStatus')}</dt><dd>{t(`statuses.${orderStatus}`)}</dd></div>
            <div><dt className="text-muted-foreground">{t('payment')}</dt><dd>{t('cod')} · {t(`statuses.${paymentStatus}`)}</dd></div>
            <div><dt className="text-muted-foreground">{t('customer')}</dt><dd>{snapshot.customer.firstName} {snapshot.customer.lastName}</dd></div>
            {snapshot.customer.email && <div><dt className="text-muted-foreground">{t('email')}</dt><dd className="break-all"><bdi>{snapshot.customer.email}</bdi></dd></div>}
            <div><dt className="text-muted-foreground">{t('mobile')}</dt><dd><bdi>{snapshot.customer.mobile}</bdi></dd></div>
          </dl>
          <div className="space-y-2 border-t pt-5">
            <h3 className="font-semibold">{t(fulfillment.method)}</h3>
            {fulfillment.method === 'DELIVERY' ? <>
              <p>{fulfillment.city.name[locale]}</p>
              <p>{snapshot.deliveryAddress?.streetAddress}, {snapshot.deliveryAddress?.building}</p>
              {snapshot.deliveryAddress?.apartment && <p>{t('apartment')}: {snapshot.deliveryAddress.apartment}</p>}
              {snapshot.deliveryAddress?.landmark && <p>{snapshot.deliveryAddress.landmark}</p>}
            </> : <>
              <p>{fulfillment.pickupLocation.name[locale]}</p>
              <p className="whitespace-pre-line">{fulfillment.pickupLocation.address[locale]}</p>
              <p className="whitespace-pre-line text-muted-foreground">{fulfillment.pickupLocation.instructions[locale]}</p>
            </>}
          </div>
          {snapshot.notes && <div className="border-t pt-5"><h3 className="font-semibold">{t('notesHeading')}</h3><p className="whitespace-pre-line break-words">{snapshot.notes}</p></div>}
          <p className="text-sm text-muted-foreground">{t('confirmationPrivacy')}</p>
          <Button nativeButton={false} render={<Link href="/products" />}>{t('continue')}</Button>
        </section>
        <OrderSummary quotation={snapshot.quotation} />
      </div>
    </div>
  );
}
