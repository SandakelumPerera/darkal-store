'use client';

import { useLocale } from 'next-intl';
import type { CartQuotation } from '@/data/cart-quotation';
import { formatPrice } from '@/utils/money';

export function CartSummary({
  quotation,
  full = true,
}: {
  quotation: CartQuotation;
  full?: boolean;
}) {
  const locale = useLocale();
  return (
    <p
      data-slot="cart-summary-prices"
      className="flex flex-wrap items-baseline justify-between gap-3 rounded-2xl bg-muted/40 p-5 tabular-nums"
    >
      <strong className="text-xl font-bold text-brand-readable">
        {formatPrice(
          full
            ? quotation.finalMerchandiseTotalFils
            : quotation.merchandiseSubtotalFils,
          locale,
        )}
      </strong>
      {full &&
        quotation.appliedDiscountCode &&
        quotation.discountAmountFils > 0 && (
          <del className="text-sm text-muted-foreground">
            {formatPrice(quotation.merchandiseSubtotalFils, locale)}
          </del>
        )}
    </p>
  );
}
