import 'server-only';

import type { CartDiscountCode, CartQuotation } from '@/data/cart-quotation';
import type { DiscountCodeType } from '@/data/discount-code';
import { CartQuotationError } from '@/lib/cart-validation';
import {
  validDiscountValue,
  validMinimumSubtotal,
} from '@/utils/discount-code';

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
  if (code.isActive !== true)
    reject('codeDisabled', 'Discount code is disabled.');
  if (code.startsAt && (!Number.isFinite(code.startsAt.getTime()) || code.startsAt.getTime() > now)) {
    reject('codeDisabled', 'Discount code has not started.');
  }
  if (
    !Number.isFinite(code.expiresAt?.getTime()) ||
    code.expiresAt.getTime() <= now
  ) {
    reject('codeExpired', 'Discount code has expired.');
  }
  if (
    !Object.hasOwn(calculations, code.type) ||
    !validDiscountValue(code.type, code.value) ||
    !validMinimumSubtotal(code.minimumSubtotalFils)
  ) {
    reject('codeInvalid', 'Discount code has invalid pricing rules.');
  }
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
