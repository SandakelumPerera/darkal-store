'use client';

import { ShoppingCart } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { cartStore, type CartDetails, type CartSelection } from '@/lib/cart-store';
import { useCart } from './use-cart';

export function AddToCartButton({ selection, details, disabled = false }: {
  selection: CartSelection; details?: CartDetails; disabled?: boolean;
}) {
  const t = useTranslations('Cart');
  const hydrated = useCart((state) => state.hydrated);
  function add() {
    const cart = cartStore.getState();
    if (selection.type === 'product') cart.addProduct(selection.productId, selection.optionKey, selection.quantity, details);
    else cart.addBundle(selection.offerId, selection.quantity, details);
  }
  return (
    <Button type="button" onClick={add} disabled={!hydrated || disabled}
      className="min-h-11 rounded-full bg-brand px-5 text-white hover:bg-brand-hover">
      <ShoppingCart aria-hidden="true" />{t('add')}
    </Button>
  );
}
