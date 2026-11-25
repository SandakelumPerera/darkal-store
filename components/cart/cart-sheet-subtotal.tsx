'use client';

import { useLocale, useTranslations } from 'next-intl';
import { formatPrice } from '@/utils/money';
import { useCart } from './use-cart';
import { useCartQuote } from './cart-provider';

// Same-selection background checks retain the last server quote for display,
// with Checkout disabled. Changed selections and invalid quotes show no old amount.
export function CartSheetSubtotal() {
  const t = useTranslations('Cart');
  const locale = useLocale();
  const items = useCart((state) => state.items);
  const hydrated = useCart((state) => state.hydrated);
  const { quotation, loading } = useCartQuote();
  if (hydrated && !items.length) return null;
  const subtotal = quotation?.merchandiseSubtotalFils ?? null;
  return (
    <dl data-slot="cart-sheet-subtotal" className="text-base font-bold tabular-nums text-brand-readable" aria-live="polite">
      <div className="flex items-center justify-between gap-4">
        <dt>{t('subtotal')}</dt>
        <dd aria-busy={loading}>
          {subtotal === null ? <span aria-label={t(loading ? 'updating' : 'subtotalUnavailable')}>—</span> : formatPrice(subtotal, locale)}
        </dd>
      </div>
    </dl>
  );
}
