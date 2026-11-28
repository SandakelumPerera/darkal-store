import { parseLocalizedNumber } from '@/utils/digits';

export interface IOptionDiscount {
  percentage: number;
  isActive: boolean;
  startsAt?: Date | null;
  expiresAt?: Date | null;
}

// Browser and API price snapshots use epoch milliseconds for expiry.
export type OptionPrice = {
  originalPrice: number;
  finalPrice: number;
  discountAmount: number;
  discountPercentage: number;
  hasDiscount: boolean;
  expiresAt: number | null;
};

function isValidPriceMinor(price: number) {
  return Number.isSafeInteger(price) && price >= 0;
}

export function parseOptionPriceInput(value: string) {
  const price = Math.round(parseLocalizedNumber(value) * 1000);
  return isValidPriceMinor(price) ? price : undefined;
}

export function validPercentage(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 99;
}

export function highestDiscountPercentage(prices: readonly OptionPrice[], now = Date.now()): number {
  let highest = 0;
  for (const price of prices) {
    if (price.hasDiscount && (price.expiresAt === null || price.expiresAt > now)) {
      highest = Math.max(highest, price.discountPercentage);
    }
  }
  return highest;
}

export function calculateOptionPrice(originalPrice: number, discount?: IOptionDiscount, now = Date.now()): OptionPrice {
  if (!isValidPriceMinor(originalPrice)) throw new RangeError('Invalid price in fils.');
  const expiresAt = discount?.expiresAt?.getTime() ?? null;
  const hasDiscount = discount?.isActive === true && validPercentage(discount.percentage)
    && (!discount.startsAt || (Number.isFinite(discount.startsAt.getTime()) && discount.startsAt.getTime() <= now))
    && (expiresAt === null || expiresAt > now);
  const discountPercentage = hasDiscount ? discount.percentage : 0;
  // Divide the price first so the percentage product stays within safe integer bounds.
  const remainder = originalPrice % 100;
  const discountAmount = ((originalPrice - remainder) / 100) * discountPercentage
    + Math.floor((remainder * discountPercentage + 50) / 100);
  return { originalPrice, finalPrice: originalPrice - discountAmount, discountAmount, discountPercentage, hasDiscount, expiresAt };
}
