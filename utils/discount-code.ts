import type { DiscountCodeType } from '@/data/discount-code';
import type { CartDiscountCode } from '@/data/cart-quotation';

const defaultValidityMs = 7 * 24 * 60 * 60 * 1000;

export function defaultDiscountExpiry(createdAt: Date) {
  return new Date(createdAt.getTime() + defaultValidityMs);
}

export function maximumDiscountExpiry(createdAt: Date) {
  const limit = new Date(createdAt);
  const day = limit.getUTCDate();
  // Clamp to the last day of the target month without changing the UTC time.
  limit.setUTCDate(1);
  limit.setUTCMonth(limit.getUTCMonth() + 2, 0);
  limit.setUTCDate(Math.min(day, limit.getUTCDate()));
  return limit;
}

export function validDiscountValue(type: DiscountCodeType, value: number) {
  return Number.isSafeInteger(value) && value > 0 && (type === 'fixed' || value <= 100);
}

export function validMinimumSubtotal(value: number) {
  return Number.isSafeInteger(value) && value >= 0;
}

export function discountCodeAvailability(code: CartDiscountCode, now: number) {
  if (!code.isActive || (code.startsAt && (!Number.isFinite(code.startsAt.getTime()) || code.startsAt.getTime() > now)))
    return 'codeDisabled' as const;
  if (!Number.isFinite(code.expiresAt?.getTime()) || code.expiresAt.getTime() <= now)
    return 'codeExpired' as const;
  if ((code.type !== 'fixed' && code.type !== 'percentage')
    || !validDiscountValue(code.type, code.value) || !validMinimumSubtotal(code.minimumSubtotalFils))
    return 'codeInvalid' as const;
  return null;
}

export function discountExpiryError(expiresAt: Date, createdAt: Date, now: Date) {
  const expiry = expiresAt.getTime();
  if (!Number.isFinite(expiry)) return 'expiryInvalid';
  if (expiry > maximumDiscountExpiry(createdAt).getTime()) return 'expiryLimit';
  if (expiry <= createdAt.getTime() || expiry <= now.getTime()) {
    return 'expiryPast';
  }
}
