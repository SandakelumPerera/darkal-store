import type { IOptionDiscount } from '@/utils/option-pricing';
import { maxProductOptions } from '@/data/product-limits';

// BSON objects already store option keys. Mongoose's Map wrapper rejects decimal
// points in keys, so use Mixed persistence with Map getters and explicit validation.
export function optionMap<T>(value: Map<string, T> | Record<string, T> | null | undefined): Map<string, T> | undefined {
  return value == null ? undefined : value instanceof Map ? value : new Map(Object.entries(value));
}
export function storeOptionMap<T>(value: Map<string, T> | Record<string, T> | undefined) {
  return value instanceof Map ? Object.fromEntries(value) : value;
}
export function validOptionKey(key: string) {
  return Boolean(key.trim()) && !key.includes('\0') && !key.startsWith('$') && !['__proto__', 'constructor', 'prototype'].includes(key);
}
export function validPrices(value: Map<string, number> | Record<string, number>) {
  const entries = optionMap(value);
  return Boolean(entries && entries.size > 0 && entries.size <= maxProductOptions && [...entries].every(([key, price]) => validOptionKey(key) && Number.isSafeInteger(price) && price >= 0));
}
export function storeDiscounts(value: Map<string, IOptionDiscount> | Record<string, IOptionDiscount> | undefined) {
  const entries = optionMap(value);
  return entries ? Object.fromEntries([...entries].map(([key, discount]) => [key, { ...discount,
    expiresAt: discount.expiresAt ? new Date(discount.expiresAt) : null,
    ...(discount.startsAt ? { startsAt: new Date(discount.startsAt) } : {}),
  }])) : undefined;
}
export function validDiscounts(value: Map<string, IOptionDiscount> | Record<string, IOptionDiscount> | undefined) {
  if (value !== undefined && (value === null || typeof value !== 'object' || Array.isArray(value))) return false;
  return [...(optionMap(value) ?? [])].every(([key, discount]) => validOptionKey(key) && discount &&
    Number.isInteger(discount.percentage) && discount.percentage >= 1 && discount.percentage <= 99 && typeof discount.isActive === 'boolean' &&
    (!discount.expiresAt || Number.isFinite(new Date(discount.expiresAt).getTime())) &&
    (!discount.startsAt || (Number.isFinite(new Date(discount.startsAt).getTime()) &&
      (!discount.expiresAt || new Date(discount.startsAt) < new Date(discount.expiresAt)))));
}
