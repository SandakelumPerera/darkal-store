'use client';

import { useTransition } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';
import { useRouter } from '@/utils/i18n/routing';
import type { CartDetails, CartSelection } from '@/lib/cart-store';
import { useCart } from './use-cart';
import { addToCart } from './add-to-cart';

export function BuyNowButton({ selection, details, disabled = false, label }: {
  selection: CartSelection; details?: CartDetails; disabled?: boolean; label?: string;
}) {
  const t = useTranslations('Cart');
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const router = useRouter();
  const hydrated = useCart((state) => state.hydrated);
  const [busy, startTransition] = useTransition();

  function buyNow() {
    if (busy || !hydrated || disabled) return;
    if (!addToCart(selection, details, details?.name ? t('addedNamed', { name: details.name[locale] }) : t('added'), false)) {
      toast.add({ type: 'error', title: t('limitNotice') });
      return;
    }
    startTransition(() => {
      router.push('/checkout');
    });
  }

  return <Button type="button" variant="outline" onClick={buyNow}
    disabled={!hydrated || disabled || busy} aria-busy={busy}
    className="min-h-11 rounded-full px-5">{label ?? t('buyNow')}</Button>;
}
