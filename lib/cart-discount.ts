import 'server-only';

import type { CartDiscountCode, CartQuotation } from '@/data/cart-quotation';
import type { DiscountCodeType } from '@/data/discount-code';
import { CartQuotationError } from '@/lib/cart-validation';
import { discountCodeAvailability } from '@/utils/discount-code';

function reject(code: string, message: string): never {
  throw new CartQuotationError(code, message, ['discountCode']);
}

// Integer half-up rounding, including 100% codes and safe-integer boundaries.
const calculations: Record<
  DiscountCodeType,
  (subtotal: number, value: number) => number
> = {
  percentage: (subtotal, value) =>
    Number((BigInt(subtotal) * BigInt(value) + BigInt(50)) / BigInt(100)),
  fixed: (subtotal, value) => Math.min(subtotal, value),
};

export function evaluateCartDiscount(
  code: CartDiscountCode | null,
  subtotal: number,
  now: number,
): (NonNullable<CartQuotation['appliedDiscountCode']> & { eligible: true })
  | (NonNullable<CartQuotation['pendingDiscountCode']> & { eligible: false; discountAmountFils: 0 }) {
  if (!Number.isSafeInteger(subtotal) || subtotal <= 0)
    reject('totalInvalid', 'Merchandise total must be positive.');
  if (!code) reject('codeNotFound', 'Discount code not found.');
  const availability = discountCodeAvailability(code, now);
  if (availability) reject(availability, 'Discount code is unavailable or invalid.');
  if (subtotal < code.minimumSubtotalFils) {
    return {
      eligible: false,
      code: code.code,
      type: code.type,
      value: code.value,
      minimumSubtotalFils: code.minimumSubtotalFils,
      remainingSubtotalFils: code.minimumSubtotalFils - subtotal,
      discountAmountFils: 0,
    };
  }
  const discountAmountFils = Math.min(
    subtotal,
    calculations[code.type](subtotal, code.value),
  );
  if (subtotal - discountAmountFils <= 0)
    reject(
      'totalInvalid',
      'Discount code must leave a positive payable amount.',
    );
  return {
    eligible: true,
    code: code.code,
    type: code.type,
    value: code.value,
    discountAmountFils,
  };
}
