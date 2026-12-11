'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Minus, Plus } from 'lucide-react';
import { ProductGallery } from './product-gallery';
import { ProductImageDisclaimer } from '@/components/shared/product-image-disclaimer';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/utils/money';
import type { StorefrontProduct } from '@/data/types';

import { OptionPrice } from './option-price';
import { AddToCartButton } from '@/components/cart/add-to-cart-button';
import { BuyNowButton } from '@/components/cart/buy-now-button';
import { maxCartQuantity } from '@/lib/cart-validation';

export function ProductDetails({
  product,
  locale,
}: {
  product: StorefrontProduct;
  locale: string;
}) {
  const language = locale === 'ar' ? 'ar' : 'en';
  const ar = language === 'ar';
  const [optionIndex, setOptionIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const option = product.options[optionIndex];
  const selection = {
    type: 'product' as const,
    productId: product._id,
    optionKey: option?.[0] ?? '',
    quantity,
  };
  const details = {
    name: product.name,
    image: product.image,
    category: product.category,
  };
  const purchaseDisabled = !product.availability || !option;

  const selectedPrice = option && product.optionPricing?.[option[0]];

  return (
    <article
      className="mx-auto my-6 grid w-full max-w-[1366px] gap-8 rounded-3xl border bg-card p-4 sm:p-7 lg:grid-cols-2 lg:gap-12"
      dir="ltr"
    >
      <ProductGallery
        image={product.image}
        blurDataURL={product.imageBlurDataURL}
        name={product.name[language]}
        arabic={ar}
      />

      <div
        className="flex min-w-0 flex-col gap-6 py-1"
        dir={ar ? 'rtl' : 'ltr'}
      >
        <nav
          aria-label={ar ? 'مسار التنقل' : 'Breadcrumb'}
          className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground"
        >
          <Link href={`/${locale}`} className="hover:text-brand-readable">
            {ar ? 'الرئيسية' : 'Home'}
          </Link>
          <ChevronRight className="size-3 rtl:rotate-180" />
          <Link
            href={`/${locale}/products?category=${product.categorySlug}`}
            className="hover:text-brand-readable"
          >
            {product.category[language]}
          </Link>
          <ChevronRight className="size-3 rtl:rotate-180" />
          <span className="text-brand-readable" aria-current="page">
            {product.name[language]}
          </span>
        </nav>
        <h1 className="text-3xl font-bold leading-tight text-brand-readable sm:text-4xl">
          {product.name[language]}
        </h1>
        <p className="text-sm text-muted-foreground">
          SKU{' '}
          <span className="ms-2 font-semibold text-brand-readable">
            {product.sku}
          </span>
        </p>
        <p className="whitespace-pre-line text-base leading-7 text-muted-foreground">
          {product.description[language]}
        </p>
        <p className="text-3xl font-bold text-brand-readable">
          {selectedPrice ? (
            <OptionPrice price={selectedPrice} locale={locale} />
          ) : (
            formatPrice(option?.[1] ?? 0, locale)
          )}
        </p>

        {product.options.length > 0 && (
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">
              {ar ? 'الكمية أو الحجم' : 'Quantity or size'}
            </legend>
            <div className="flex flex-wrap gap-2">
              {product.options.map(([size, price], index) => (
                <button
                  key={size}
                  type="button"
                  aria-pressed={index === optionIndex}
                  onClick={() => setOptionIndex(index)}
                  className={`rounded-xl border px-4 py-2 text-sm ${index === optionIndex ? 'border-brand bg-brand-soft text-brand-readable' : 'hover:bg-muted'}`}
                >
                  {size} ·{' '}
                  {product.optionPricing?.[size] ? (
                    <OptionPrice
                      compact
                      price={product.optionPricing[size]}
                      locale={locale}
                    />
                  ) : (
                    formatPrice(price, locale)
                  )}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {product.availability && (
          <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
            {ar ? 'متوفر' : 'Available'}
          </p>
        )}
        {product.notes?.[language] && (
          <div className="space-y-2 border-t pt-5">
            <h2 className="font-semibold">
              {ar ? 'ملاحظات إضافية' : 'Additional notes'}
            </h2>
            <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {product.notes[language]}
            </p>
          </div>
        )}
        {product.availability ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center overflow-hidden rounded-full border bg-muted/30">
              <Button
                variant="ghost"
                size="icon"
                aria-label={ar ? 'تقليل الكمية' : 'Decrease quantity'}
                disabled={quantity === 1}
                onClick={() => setQuantity((value) => value - 1)}
              >
                <Minus />
              </Button>
              <span className="min-w-12 text-center tabular-nums">
                {quantity}
              </span>
              <Button
                variant="ghost"
                size="icon"
                disabled={quantity >= maxCartQuantity}
                aria-label={ar ? 'زيادة الكمية' : 'Increase quantity'}
                onClick={() => setQuantity((value) => value + 1)}
              >
                <Plus />
              </Button>
            </div>
            <AddToCartButton
              disabled={purchaseDisabled}
              selection={selection}
              details={details}
            />
            <BuyNowButton
              disabled={purchaseDisabled}
              selection={selection}
              details={details}
            />
          </div>
        ) : (
          <p role="status" className="rounded-lg bg-muted/50 px-4 py-3 text-sm font-medium text-muted-foreground">
            {ar ? 'غير متوفر حالياً. سيتوفر قريباً.' : 'Currently unavailable. Will be available soon.'}
          </p>
        )}
      </div>
    </article>
  );
}
