import { Suspense } from 'react';
import { setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { OrderConfirmation } from '@/components/checkout/order-confirmation';
import { CheckoutLoading } from '@/components/checkout/checkout-status';
import { getSiteConfig } from '@/config/site';

export function generateMetadata(): Metadata {
  return { title: `Order | ${getSiteConfig().name}`, robots: { index: false, follow: false } };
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
