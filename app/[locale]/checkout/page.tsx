import { Suspense } from 'react';
import { connection } from 'next/server';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getPageMetadata } from '@/lib/page-metadata';
import { ShieldCheck } from 'lucide-react';
import { getPublicDeliveryConfig } from '@/lib/delivery-config';
import { CheckoutContent } from '@/components/checkout/checkout-content';
import { ProductImageDisclaimer } from '@/components/shared/product-image-disclaimer';
import { CheckoutLoading, CheckoutUnavailable } from '@/components/checkout/checkout-status';

export function generateMetadata() {
  return getPageMetadata('checkout');
}
export default async function CheckoutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Checkout' });
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 pb-24 sm:px-6 lg:py-12">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div><p className="mb-2 text-sm font-medium text-brand-readable">{t('guest')}</p>
          <h1 className="text-3xl font-bold sm:text-4xl">{t('title')}</h1>
          <p className="mt-3 text-muted-foreground">{t('description')}</p>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck aria-hidden className="size-5 text-brand-readable" />{t('codOnly')}</p>
      </header>
      <ProductImageDisclaimer className="mb-6" />
      <Suspense fallback={<CheckoutLoading />}><CheckoutConfiguration /></Suspense>
    </div>
  );
}
async function CheckoutConfiguration() {
  await connection();
  let config;
  try { config = await getPublicDeliveryConfig(); }
  catch { return <CheckoutUnavailable />; }
  return <CheckoutContent config={config} />;
}
