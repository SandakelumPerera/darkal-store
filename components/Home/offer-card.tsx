import { CatalogImage } from '@/components/shared/catalog-image';
import Link from 'next/link';
import { Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card, CardContent } from '@/components/ui/card';
import type { Offer } from '@/data/types';
import { formatPrice } from '@/utils/money';
import OfferCountdown from './offer-countdown';
import { AddToCartButton } from '@/components/cart/add-to-cart-button';
import { BuyNowButton } from '@/components/cart/buy-now-button';

export default function OfferCard({
  offer,
  locale,
  details = false,
}: {
  offer: Offer;
  locale: string;
  details?: boolean;
}) {
  const t = useTranslations('Offers');
  const language = locale === 'ar' ? 'ar' : 'en';
  const { originalPriceMinor, reducedPriceMinor } = offer;
  const selection = {
    type: 'bundle' as const,
    offerId: offer._id,
    quantity: 1,
  };
  const cartDetails = {
    name: offer.title,
    image: offer.productImage,
    contents: offer.items.map(({ product, optionKey, quantity }) => ({
      name: product.name,
      optionKey,
      quantity,
    })),
  };
  const percentage = new Intl.NumberFormat(locale, {
    numberingSystem: 'latn',
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(offer.discountPercentage / 100);

  return (
    <Card className="relative h-full gap-0 rounded-3xl bg-card py-0 shadow-lg ring-0">
      {!details && (
        <Link
          href={`/${locale}/offers/${offer._id}`}
          className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring"
          aria-label={`${t('viewDetails')}: ${offer.title[language]}`}
        />
      )}
        <CardContent className="grid h-full gap-0 p-0 md:grid-cols-[2fr_3fr]">
          <div className="relative min-h-64 overflow-hidden bg-muted sm:min-h-80 md:min-h-[390px]">
            <CatalogImage
              src={offer.productImage}
              alt={offer.title[language]}
              blurDataURL={offer.imageBlurDataURL}
              sizes="(min-width: 1366px) 515px, (min-width: 768px) 40vw, 100vw"
              className="object-cover"
            />
            <span className="absolute start-3 top-3 inline-flex items-center gap-2 rounded-full bg-brand px-3 py-2 text-xs font-bold text-white shadow-md">
              <Tag aria-hidden="true" className="size-3.5" />
              {t(offer.type === 'bundle' ? 'bundleBadge' : 'badge')}
            </span>
          </div>
          <div className="flex flex-col items-start gap-5 p-6 sm:p-8">
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold leading-tight text-brand-readable sm:text-2xl">
                {offer.title[language]}
              </h2>
              {!offer.expiresAt ? (
                <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  {t('limited')}
                </p>
              ) : (
                <OfferCountdown targetDate={offer.expiresAt} />
              )}
            </div>
            <p className="text-sm font-medium leading-6 text-card-foreground">
              {offer.description[language]}
            </p>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="sr-only">{t('originalPrice')}</span>
              <del className="text-sm text-muted-foreground">
                {formatPrice(originalPriceMinor, locale)}
              </del>
              <span className="sr-only">{t('offerPrice')}</span>
              <strong className="text-3xl font-bold text-brand-readable">
                {formatPrice(reducedPriceMinor, locale)}
              </strong>
              <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand dark:bg-muted dark:text-brand-readable">
                {t('discount', { percentage })}
              </span>
            </div>
            <div className="relative z-20 flex flex-wrap gap-3">
              <AddToCartButton selection={selection} details={cartDetails} />
              <BuyNowButton
                selection={selection}
                details={cartDetails}
                label={t('orderNow')}
              />
            </div>
            {details && (
              <div className="w-full border-t border-border pt-5">
                <h3 className="mb-3 font-semibold">{t('included')}</h3>
                <ul className="space-y-3">
                  {offer.items.map(({ product, optionKey, quantity }) => (
                    <li
                      key={`${product._id}-${optionKey}`}
                      className="flex flex-wrap justify-between gap-2 text-sm"
                    >
                      <Link
                        href={`/${locale}/products/${product._id}`}
                        className="text-brand-readable underline-offset-4 hover:underline"
                      >
                        {product.name[language]} ({optionKey})
                      </Link>
                      <span className="text-muted-foreground">
                        {t('quantity', { count: quantity })}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </CardContent>
    </Card>
  );
}
