'use client';

import Image from 'next/image';
import { Package, Trash2 } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { QuotedLine } from '@/data/cart-quotation';
import {
  cartLineKey,
  cartStore,
  type CartDetails,
  type CartSelection,
} from '@/lib/cart-store';
import { formatPrice } from '@/utils/money';
import { CartQuantity } from './cart-quantity';
import { CartItemNotes } from './cart-item-notes';

export function CartItem({
  item,
  quote,
  details,
  invalid = false,
  full = false,
}: {
  item: CartSelection;
  quote?: QuotedLine;
  details?: CartDetails;
  invalid?: boolean;
  full?: boolean;
}) {
  const locale = useLocale();
  const language = locale === 'ar' ? 'ar' : 'en';
  const t = useTranslations('Cart');
  const name =
    quote?.presentation?.name?.[language] ??
    details?.name?.[language] ??
    t(item.type, {
      id: item.type === 'product' ? item.productId : item.offerId,
    });
  const image = quote?.presentation?.image ?? details?.image;
  const category =
    quote?.presentation?.category?.[language] ??
    details?.category?.[language] ??
    t(item.type === 'bundle' ? 'bundleCategory' : 'productCategory');
  const contents =
    item.type === 'bundle' ? (quote?.options ?? details?.contents) : undefined;
  const key = cartLineKey(item);
  return (
    <li
      data-invalid={invalid || undefined}
      className="grid grid-cols-[5rem_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-2xl border bg-card p-4 shadow-sm sm:grid-cols-[5rem_minmax(0,1fr)_auto]"
    >
      <div className="relative row-span-2 size-20 overflow-hidden rounded-2xl bg-muted">
        {image ? (
          <Image
            src={image}
            alt={name}
            fill
            unoptimized
            sizes="80px"
            className="object-cover"
          />
        ) : (
          <Package
            aria-hidden="true"
            className="m-auto size-10 h-full text-muted-foreground"
          />
        )}
      </div>
      <div className="col-start-2 row-start-1 min-w-0 space-y-1.5">
        <p
          data-slot="cart-item-category"
          className="break-words text-sm font-medium text-emerald-700 dark:text-emerald-400"
        >
          {category}
        </p>
        <h3 className="break-words text-base font-semibold leading-snug text-brand-readable">
          {name}
        </h3>
        {item.type === 'product' ? (
          <p className="text-sm text-muted-foreground">{item.optionKey}</p>
        ) : (
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">
              {t('bundleLabel')}
            </p>
            <ul className="space-y-1 text-sm text-muted-foreground">
              {contents?.map((entry, index) => (
                <li key={index}>
                  {entry.name?.[language] ?? t('includedProduct')} ·{' '}
                  {entry.optionKey} × {entry.quantity}
                </li>
              ))}
            </ul>
          </div>
        )}
        {invalid && (
          <p className="text-sm text-destructive">{t('invalidLine')}</p>
        )}
      </div>
      <div className="col-start-2 row-start-2 space-y-2 self-end text-sm tabular-nums">
        {quote && (
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <strong className="font-bold text-base text-brand-readable">
              {formatPrice(quote.lineTotalFils, locale)}
            </strong>
            {full &&
              quote.originalLineTotalFils !== undefined &&
              quote.originalLineTotalFils > quote.lineTotalFils && (
                <del className="text-muted-foreground">
                  {formatPrice(quote.originalLineTotalFils, locale)}
                </del>
              )}
          </p>
        )}
      </div>
      <div
        data-slot="cart-item-actions"
        className="col-span-full flex items-center justify-between gap-3 border-t pt-3 sm:col-span-1 sm:col-start-3 sm:row-span-2 sm:row-start-1 sm:flex-col-reverse sm:items-end sm:border-0 sm:pt-0"
      >
        <CartQuantity lineKey={key} quantity={item.quantity} name={name} />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 shrink-0 rounded-lg text-destructive hover:bg-destructive/10"
          aria-label={t('removeNamed', { name })}
          onClick={() => cartStore.getState().remove(key)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <CartItemNotes lineKey={key} name={name} />
    </li>
  );
}
