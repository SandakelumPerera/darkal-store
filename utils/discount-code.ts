import type { DiscountCodeType } from '@/data/discount-code';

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

export function discountExpiryError(expiresAt: Date, createdAt: Date, now: Date, previousExpiry?: Date) {
  const expiry = expiresAt.getTime();
  if (!Number.isFinite(expiry)) return 'expiryInvalid';
  if (expiry > maximumDiscountExpiry(createdAt).getTime()) return 'expiryLimit';
  if (expiry <= createdAt.getTime() || (expiry <= now.getTime() && expiry !== previousExpiry?.getTime())) {
    return 'expiryPast';
  }
}
