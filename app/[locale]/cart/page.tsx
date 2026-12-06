import { getTranslations, setRequestLocale } from 'next-intl/server';
import { CartContent } from '@/components/cart/cart-content';
import { ProductImageDisclaimer } from '@/components/shared/product-image-disclaimer';
import { buttonVariants } from '@/components/ui/button';
import { Link } from '@/utils/i18n/routing';

export default async function CartPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'Cart' });
  return (
    <div className="mx-auto w-full max-w-[1366px] px-4 py-10 pb-28 sm:px-6 lg:px-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-brand-readable">{t('title')}</h1>
        <Link href="/products" className={buttonVariants({ variant: 'outline', className: 'min-h-11 rounded-full' })}>{t('continue')}</Link>
      </div>
      <CartContent full />
      <ProductImageDisclaimer className="mt-6" />
    </div>
  );
}
