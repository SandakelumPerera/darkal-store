'use client';

import { Minus, Plus } from 'lucide-react';
import { normalizeDigits } from '@/utils/digits';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cartStore } from '@/lib/cart-store';
import { maxCartQuantity } from '@/lib/cart-validation';

export function CartQuantity({
  lineKey,
  quantity,
  name,
}: {
  lineKey: string;
  quantity: number;
  name: string;
}) {
  const t = useTranslations('Cart');
  return (
    <div className="flex w-fit items-center rounded-xl border bg-muted/30">
      <Button
        type="button"
        variant="ghost"
        className="size-8 rounded-lg [&_svg]:size-3.5"
        size="icon"
        aria-label={t('decrease', { name })}
        disabled={quantity <= 1}
        onClick={() => cartStore.getState().decrease(lineKey)}
      >
        <Minus aria-hidden="true" />
      </Button>
      <Input
        key={quantity}
        type="number"
        inputMode="numeric"
        min={1}
        max={maxCartQuantity}
        step={1}
        aria-label={t('quantityFor', { name })}
        defaultValue={quantity}
        className="h-8 w-8 appearance-none border-0 px-0 text-center text-sm shadow-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur();
        }}
        onBlur={(event) => {
          const raw = normalizeDigits(event.currentTarget.value);
          if (
            !/^\d+$/.test(raw) ||
            !cartStore.getState().setQuantity(lineKey, Number(raw))
          ) {
            event.currentTarget.value = String(quantity);
          }
        }}
      />
      <Button
        type="button"
        variant="ghost"
        className="size-8 rounded-lg [&_svg]:size-3.5"
        size="icon"
        aria-label={t('increase', { name })}
        disabled={quantity >= maxCartQuantity}
        onClick={() => cartStore.getState().increase(lineKey)}
      >
        <Plus aria-hidden="true" />
      </Button>
    </div>
  );
}
