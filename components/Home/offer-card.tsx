import Link from 'next/link';
import { Flame, Tag } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CatalogImage } from '@/components/shared/catalog-image';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AddToCartButton } from '@/components/cart/add-to-cart-button';
import { BuyNowButton } from '@/components/cart/buy-now-button';
import type { Offer } from '@/data/types';
import { formatPrice } from '@/utils/money';
import OfferCountdown from './offer-countdown';

export default function OfferCard({
  offer,
  locale,
  details = false,
  featured = false,
}: {
  offer: Offer;
  locale: string;
  details?: boolean;
  featured?: boolean;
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
    contents: [],
  };

  const percentage = new Intl.NumberFormat(locale, {
    numberingSystem: 'latn',
    style: 'percent',
    maximumFractionDigits: 2,
  }).format(offer.discountPercentage / 100);

  return (
    <Card
      className={`relative h-full min-w-0 overflow-hidden rounded-3xl border-0 bg-[#fbf6f0] py-0 shadow-sm ring-1 ring-border/70 dark:bg-card ${
        featured ? 'lg:shadow-lg' : ''
      }`}
    >
      {!details && (
        <Link
          href={`/${locale}/offers/${offer._id}`}
          aria-label={`${t('viewDetails')}: ${offer.title[language]}`}
          className="absolute inset-0 z-10 rounded-3xl focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-ring"
        />
      )}

      <CardContent
        className={`grid h-full min-w-0 grid-cols-1 gap-0 p-0 ${
          featured || details ? 'lg:grid-cols-[38%_minmax(0,1fr)]' : ''
        }`}
      >
        {/* Image Section */}
        <div
          className={`relative min-w-0 overflow-hidden bg-muted ${
            featured || details
              ? 'aspect-[4/3] lg:aspect-auto lg:min-h-[380px]'
              : 'aspect-[16/10]'
          }`}
        >
          <CatalogImage
            src={offer.productImage}
            alt={offer.title[language]}
            blurDataURL={offer.imageBlurDataURL}
            sizes={
              featured || details
                ? '(min-width: 1366px) 515px, (min-width: 1024px) 38vw, 100vw'
                : '(min-width: 1024px) 28vw, (min-width: 640px) 45vw, 100vw'
            }
            className="h-full w-full object-cover"
          />

          <Badge className="pointer-events-none absolute start-3.5 top-3.5 z-20 gap-1.5 rounded-full bg-[#5c0d24] px-3.5 py-1.5 text-xs font-bold text-white shadow-md hover:bg-[#5c0d24]">
            <Tag aria-hidden="true" className="size-3.5" />
            <span>{t(offer.type === 'bundle' ? 'bundleBadge' : 'badge')}</span>
          </Badge>

          {(featured || details) && (
            <svg
              viewBox="0 0 60 420"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 end-0 hidden h-full w-10 text-[#fbf6f0] dark:text-card lg:block rtl:-scale-x-100"
            >
              <path
                d="M60 0 C20 90, 50 180, 22 280 C5 345, 32 390, 60 420 L60 0 Z"
                fill="currentColor"
              />
            </svg>
          )}
        </div>

        {/* Content Section */}
        <div
          className={`min-w-0 p-5 sm:p-7 ${
            featured || details
              ? 'grid content-center gap-6 lg:p-10 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-center'
              : 'flex flex-col justify-between gap-5'
          }`}
        >
          {/* Title & Description */}
          <div className="min-w-0 space-y-2.5">
            <h2
              className={`font-serif font-bold leading-tight text-[#5c0d24] dark:text-brand-readable ${
                featured || details
                  ? 'text-2xl sm:text-4xl'
                  : 'text-xl sm:text-2xl'
              }`}
            >
              {offer.title[language]}
            </h2>

            <p className="max-w-xl text-sm font-medium leading-6 text-card-foreground/90">
              {offer.description[language]}
            </p>
          </div>

          {/* Limited Badge & Countdown */}
          <div
            className={`flex flex-col gap-2.5 ${
              featured || details
                ? 'xl:col-start-2 xl:row-start-1 xl:items-center'
                : 'w-full items-start'
            }`}
          >
            <Badge className="gap-1.5 rounded-full bg-[#3b7a1e] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#3b7a1e]">
              <Flame className="size-3.5" aria-hidden="true" />
              <span>{t('limited')}</span>
            </Badge>

            {offer.expiresAt && <OfferCountdown targetDate={offer.expiresAt} />}
          </div>

          {/* Pricing & Actions */}
          <div
            className={`flex flex-col gap-4 ${
              featured || details ? 'xl:col-span-2' : ''
            }`}
          >
            <div className="flex flex-wrap items-baseline gap-2.5 sm:gap-3">
              <span className="sr-only">{t('originalPrice')}</span>
              <del className="text-sm font-medium text-muted-foreground sm:text-base">
                {formatPrice(originalPriceMinor, locale)}
              </del>

              <span className="sr-only">{t('offerPrice')}</span>
              <strong className="text-2xl font-extrabold tracking-tight text-[#5c0d24] dark:text-brand-readable sm:text-3xl">
                {formatPrice(reducedPriceMinor, locale)}
              </strong>

              <Badge
                variant="secondary"
                className="rounded-full bg-[#f5e1e4] px-3 py-1 text-xs font-bold text-[#6b1d2f] dark:bg-muted dark:text-brand-readable"
              >
                {t('discount', { percentage })}
              </Badge>
            </div>

            <div className="relative z-20 flex flex-wrap items-center gap-3">
              <AddToCartButton selection={selection} details={cartDetails} />

              {(featured || details) && (
                <BuyNowButton
                  selection={selection}
                  details={cartDetails}
                  label={t('orderNow')}
                />
              )}

              {!details && (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-10 rounded-full border-border bg-background/80 px-5 text-sm font-semibold text-brand-readable hover:bg-muted"
                >
                  <Link href={`/${locale}/offers/${offer._id}`}>
                    {t('viewDetails')}
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
