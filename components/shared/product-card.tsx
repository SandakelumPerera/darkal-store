import { CatalogImage } from '@/components/shared/catalog-image';
import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ProductCardCart } from '@/components/products/product-card-cart';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';

import type { StorefrontProduct } from '@/data/types';
import { DiscountBadge, OptionPrice } from '@/components/products/option-price';
import { formatPriceRange } from '@/utils/money';

export default function ProductCard({
  product,
  locale,
}: {
  product: StorefrontProduct;
  locale: string;
}) {
  const t = useTranslations('Cart');
  const language = locale === 'ar' ? 'ar' : 'en';
  const prices = product.options.length
    ? product.options.map(([, price]) => price)
    : [product.priceMinor];
  const firstOption = product.options[0];
  const firstOptionPrice = firstOption && product.optionPricing[firstOption[0]];
  const displayPrice = firstOptionPrice?.hasDiscount
    ? firstOptionPrice
    : undefined;

  const minimumPrice = Math.min(...prices);
  const maximumPrice = Math.max(...prices);

  const productLink = (
    <Link
      href={`/${locale}/${product.categorySlug}/${product.slug}`}
      className="block rounded-t-3xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <CardContent className="gap-0 p-2.5">
        <div className="relative aspect-square overflow-hidden bg-muted">
          <CatalogImage
            src={product.image}
            alt={product.name[language]}
            blurDataURL={product.imageBlurDataURL}
            sizes="(min-width: 1366px) 300px, (min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-transform duration-300 ease-in-out group-hover:scale-105 group-focus-visible:scale-105 ${product.availability ? '' : 'grayscale opacity-70'}`}
          />
          <span
            aria-hidden="true"
            className="absolute start-3 top-3 z-10 flex size-8 items-center justify-center rounded-full bg-card/95 text-brand-readable shadow-sm"
          >
            <Heart className="size-4" strokeWidth={1.5} />
          </span>
          {product.availability ? (
            <DiscountBadge prices={Object.values(product.optionPricing)} />
          ) : (
            <span className="absolute bottom-3 start-3 z-10 rounded-full border border-border bg-card px-3 py-1 text-xs font-semibold text-card-foreground shadow-sm">
              {t('unavailable')}
            </span>
          )}
        </div>
        <h3 className="min-h-16 px-1.5 py-4 text-xs font-semibold leading-5 text-brand-readable sm:text-sm">
          {product.name[language]}
        </h3>
      </CardContent>
    </Link>
  );

  return (
    <div className="group h-full">
      <Card className="h-full gap-0 rounded-3xl border border-border/60 bg-card py-0 shadow-sm ring-0 transition-shadow duration-300 hover:shadow-md">
        {product.availability ? (
          productLink
        ) : (
          <Tooltip>
            <TooltipTrigger render={productLink} />
            <TooltipContent>{t('unavailableHint')}</TooltipContent>
          </Tooltip>
        )}
        <CardFooter className="mt-auto flex-wrap justify-between gap-2 border-t border-border/60 px-4 py-2.5">
          <p className="flex flex-wrap items-baseline gap-1 text-sm font-bold text-brand-readable sm:text-base">
            {displayPrice ? (
              <OptionPrice card price={displayPrice} locale={locale} />
            ) : (
              <span>
                {formatPriceRange(minimumPrice, maximumPrice, locale)}
              </span>
            )}
            {product.unit && (displayPrice || prices.length === 1) && (
              <span className="text-[10px] font-medium text-muted-foreground">
                / {product.unit[language]}
              </span>
            )}
          </p>
          {product.availability && (
            <ProductCardCart product={product} locale={locale} />
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
