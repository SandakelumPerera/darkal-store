import { Suspense } from 'react';
import { setRequestLocale } from 'next-intl/server';
import { getPageMetadata, type LocaleMetadataProps } from '@/lib/page-metadata';
import { OrderConfirmation } from '@/components/checkout/order-confirmation';
import { CheckoutLoading } from '@/components/checkout/checkout-status';

export function generateMetadata({ params }: LocaleMetadataProps) {
  return getPageMetadata(params, 'order');
}
export default function OrderPage({ params }: {
  params: Promise<{ locale: string; reference: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
      <Suspense fallback={<CheckoutLoading />}><OrderContent params={params} /></Suspense>
    </div>
  );
}
async function OrderContent({ params }: { params: Promise<{ locale: string; reference: string }> }) {
  const { locale, reference } = await params;
  setRequestLocale(locale);
  return <OrderConfirmation reference={reference} />;
}
