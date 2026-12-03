'use client';

import { useState } from 'react';
import { Plus, ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverTitle,
  PopoverTrigger,
} from '@/components/ui/popover';
import { useCart } from '@/components/cart/use-cart';
import { addToCart } from '@/components/cart/add-to-cart';
import type { StorefrontProduct } from '@/data/types';
import { OptionMenuPrice } from './option-price';

export function ProductCardCart({ product, locale }: {
  product: StorefrontProduct;
  locale: string;
}) {
  const t = useTranslations('Cart');
  const hydrated = useCart((state) => state.hydrated);
  const items = useCart((state) => state.items);
  const [limitReached, setLimitReached] = useState(false);
  const disabled = !hydrated || !product.availability || !product.options.length;
  const singleOption = product.options.length === 1;
  const quantity = items.reduce((total, item) => total + (
    item.type === 'product' && item.productId === product._id ? item.quantity : 0
  ), 0);

  function add(optionKey: string) {
    const added = addToCart({ type: 'product', productId: product._id, optionKey, quantity: 1 }, {
      name: product.name,
      image: product.image,
      category: product.category,
    }, t('addedNamed', { name: product.name[locale === 'ar' ? 'ar' : 'en'] }));
    setLimitReached(!added);
  }

  const cartButton = (
    <Button
      type="button"
      size="icon"
      disabled={disabled}
      onClick={singleOption ? () => add(product.options[0][0]) : undefined}
      aria-label={`${singleOption ? t('add') : t('chooseOptions')}: ${product.name[locale === 'ar' ? 'ar' : 'en']}`}
      className="relative size-11 rounded-[13px] border border-zinc-950 bg-zinc-800 text-white shadow-lg hover:bg-zinc-700"
    >
      <ShoppingCart aria-hidden="true" className="size-5" />
      {hydrated && quantity > 0 && (
        <span className="absolute -end-2 -top-2 min-w-5 rounded-full bg-background px-1 text-xs font-bold text-brand-readable ring-1 ring-border">
          {quantity}
        </span>
      )}
    </Button>
  );

  return (
    <div className="relative">
      {singleOption ? (
        cartButton
      ) : (
        <Popover>
          <PopoverTrigger render={cartButton} />
          <PopoverContent
            side="top"
            align="end"
            sideOffset={12}
            collisionAvoidance={{ side: 'none', align: 'shift', fallbackAxisSide: 'none' }}
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            className="relative w-[296px] max-w-[calc(100vw-2rem)] gap-0 rounded-[18px] p-4 shadow-[0_12px_32px_-8px_rgba(0,0,0,0.25)] ring-0"
          >
            <span aria-hidden="true" className="pointer-events-none absolute end-4 -bottom-1.5 size-3 rotate-45 bg-popover" />
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border/60 pb-2">
              <PopoverTitle className="text-xs font-semibold leading-4">{t('availableOptions')}</PopoverTitle>
              <PopoverDescription className="text-[11px] leading-4">{t('clickToAdd')}</PopoverDescription>
            </div>
            <ul className="max-h-[min(20rem,calc(var(--available-height)-4rem))] overflow-y-auto pt-1">
              {product.options.map(([optionKey, price]) => (
                <li key={optionKey}>
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={disabled}
                    aria-label={t('addOptionToCart', { option: optionKey })}
                    onClick={() => add(optionKey)}
                    className="h-auto min-h-14 w-full justify-between gap-2 rounded-lg px-0.5 py-2.5 text-start whitespace-normal hover:bg-muted/50"
                  >
                    <OptionMenuPrice optionKey={optionKey} locale={locale} price={product.optionPricing[optionKey] ?? {
                      originalPrice: price, finalPrice: price, discountAmount: 0,
                      discountPercentage: 0, hasDiscount: false, expiresAt: null,
                    }} />
                    <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-lg border border-border bg-background text-foreground">
                      <Plus className="size-3.5" strokeWidth={1.5} />
                    </span>
                  </Button>
                </li>
              ))}
            </ul>
            {limitReached && <p role="status" className="px-2 pb-2 text-xs text-destructive">{t('limitNotice')}</p>}
          </PopoverContent>
        </Popover>
      )}
      {singleOption && limitReached && (
        <p role="status" className="absolute end-0 top-full z-10 mt-2 w-64 rounded-lg border bg-background p-2 text-xs text-destructive shadow-md">
          {t('limitNotice')}
        </p>
      )}
    </div>
  );
}
