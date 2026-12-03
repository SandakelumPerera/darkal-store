'use client';

import { ShoppingCart } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import type { CartDetails, CartSelection } from '@/lib/cart-store';
import { addToCart } from './add-to-cart';
import { useCart } from './use-cart';

export function AddToCartButton({ selection, details, disabled = false }: {
  selection: CartSelection; details?: CartDetails; disabled?: boolean;
}) {
  const t = useTranslations('Cart');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const hydrated = useCart((state) => state.hydrated);
  function add() {
    addToCart(selection, details, details?.name ? t('addedNamed', { name: details.name[locale] }) : t('added'));
  }
  return (
    <Button type="button" onClick={add} disabled={!hydrated || disabled}
      className="min-h-11 rounded-full bg-brand px-5 text-white hover:bg-brand-hover">
      <ShoppingCart aria-hidden="true" />{t('add')}
    </Button>
  );
}
