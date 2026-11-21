'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Autoplay from 'embla-carousel-autoplay';
import { ChevronRight, Minus, Plus, Package, Share2, ShoppingCart } from 'lucide-react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { formatPrice } from '@/utils/money';
import type { StorefrontProduct } from '@/lib/storefront-products';

import { OptionPrice } from './option-price';

export function ProductDetails({ product, locale }: { product: StorefrontProduct; locale: string }) {
  const language = locale === 'ar' ? 'ar' : 'en';
  const ar = language === 'ar';
  const [optionIndex, setOptionIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const autoplay = useMemo(() => Autoplay({ delay: 3500, stopOnInteraction: false, stopOnMouseEnter: true }), []);
  const option = product.options[optionIndex];

  const selectedPrice = option && product.optionPricing?.[option[0]];

  async function shareProduct() {
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name[language], url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.add({ type: 'success', title: ar ? 'تم نسخ الرابط' : 'Product link copied' });
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.add({ type: 'error', title: ar ? 'تعذرت مشاركة المنتج' : 'Could not share product' });
    }
  }

  return (
    <article className="mx-auto my-6 grid w-full max-w-[1366px] gap-8 rounded-3xl border bg-card p-4 sm:p-7 lg:grid-cols-2 lg:gap-12" dir="ltr">
      <div className="min-w-0">
        <div className="relative overflow-hidden rounded-3xl border bg-white">
          {product.images.length > 0 ? (
            <Carousel opts={{ loop: true }} plugins={product.images.length > 1 ? [autoplay] : []} className="w-full" aria-label={ar ? 'صور المنتج' : 'Product images'}>
              <CarouselContent>
                {product.images.map((src, index) => (
                  <CarouselItem key={src}>
                    <div className="relative aspect-square">
                      <Image unoptimized fill priority={index === 0} src={src} alt={`${product.name[language]} ${index + 1}`} sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain p-7 sm:p-12" />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              {product.images.length > 1 && <><CarouselPrevious className="left-3" /><CarouselNext className="right-3" /></>}
            </Carousel>
          ) : <div className="grid aspect-square place-items-center text-muted-foreground"><Package className="size-16" /></div>}
          <Button onClick={shareProduct} className="absolute bottom-4 right-4 rounded-xl bg-brand text-white hover:bg-brand-hover"><Share2 />{ar ? 'مشاركة المنتج' : 'Share product'}</Button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-6 py-1" dir={ar ? 'rtl' : 'ltr'}>
        <nav aria-label={ar ? 'مسار التنقل' : 'Breadcrumb'} className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground">
          <Link href={`/${locale}`} className="hover:text-brand-readable">{ar ? 'الرئيسية' : 'Home'}</Link>
          <ChevronRight className="size-3 rtl:rotate-180" />
          <Link href={`/${locale}/products?category=${product.categorySlug}`} className="hover:text-brand-readable">{product.category[language]}</Link>
          <ChevronRight className="size-3 rtl:rotate-180" />
          <span className="text-brand-readable" aria-current="page">{product.name[language]}</span>
        </nav>
        <h1 className="text-3xl font-bold leading-tight text-brand-readable sm:text-4xl">{product.name[language]}</h1>
        <p className="text-sm text-muted-foreground">SKU <span className="ms-2 font-semibold text-brand-readable">{product.sku}</span></p>
        <p className="whitespace-pre-line text-base leading-7 text-muted-foreground">{product.description[language]}</p>
        <p className="text-3xl font-bold text-brand-readable">{selectedPrice ? <OptionPrice price={selectedPrice} locale={locale} /> : formatPrice(option?.[1] ?? 0, locale)}</p>

        {product.options.length > 0 && (
          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">{ar ? 'الكمية أو الحجم' : 'Quantity or size'}</legend>
            <div className="flex flex-wrap gap-2">
              {product.options.map(([size, price], index) => (
                <button key={size} type="button" aria-pressed={index === optionIndex} onClick={() => setOptionIndex(index)} className={`rounded-xl border px-4 py-2 text-sm ${index === optionIndex ? 'border-brand bg-brand-soft text-brand-readable' : 'hover:bg-muted'}`}>
                  {size} · {product.optionPricing?.[size] ? <OptionPrice compact price={product.optionPricing[size]} locale={locale} /> : formatPrice(price, locale)}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <p className={`text-sm font-medium ${product.availability ? 'text-emerald-700 dark:text-emerald-400' : 'text-muted-foreground'}`}>
          {product.availability ? (ar ? 'متوفر' : 'Available') : (ar ? 'غير متوفر حالياً' : 'Currently unavailable')}
        </p>
        {product.notes?.[language] && (
          <div className="space-y-2 border-t pt-5">
            <h2 className="font-semibold">{ar ? 'ملاحظات إضافية' : 'Additional notes'}</h2>
            <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{product.notes[language]}</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center overflow-hidden rounded-full border bg-muted/30">
            <Button variant="ghost" size="icon" aria-label={ar ? 'تقليل الكمية' : 'Decrease quantity'} disabled={quantity === 1} onClick={() => setQuantity((value) => value - 1)}><Minus /></Button>
            <span className="min-w-12 text-center tabular-nums">{quantity}</span>
            <Button variant="ghost" size="icon" aria-label={ar ? 'زيادة الكمية' : 'Increase quantity'} onClick={() => setQuantity((value) => value + 1)}><Plus /></Button>
          </div>
          <Button className="min-h-12 flex-1 rounded-full bg-brand px-8 text-white hover:bg-brand-hover" disabled title={ar ? 'الطلب عبر الإنترنت غير متاح بعد' : 'Online ordering is not available yet'}>
            <ShoppingCart />{ar ? 'أضف إلى السلة' : 'Add to Cart'}
          </Button>
        </div>
      </div>
    </article>
  );
}
