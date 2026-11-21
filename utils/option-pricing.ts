export interface IOptionDiscount {
  percentage: number;
  isActive: boolean;
  expiresAt: Date | null;
}

export function validPercentage(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 99;
}

export function calculateOptionPrice(originalPrice: number, discount?: IOptionDiscount, now = Date.now()) {
  if (!Number.isSafeInteger(originalPrice) || originalPrice < 0) throw new RangeError('Invalid price in fils.');
  const expiresAt = discount?.expiresAt?.getTime() ?? null;
  const hasDiscount = discount?.isActive === true && validPercentage(discount.percentage)
    && (expiresAt === null || expiresAt > now);
  const discountPercentage = hasDiscount ? discount.percentage : 0;
  // Divide the price first so the percentage product stays within safe integer bounds.
  const remainder = originalPrice % 100;
  const discountAmount = ((originalPrice - remainder) / 100) * discountPercentage
    + Math.floor((remainder * discountPercentage + 50) / 100);
  return { originalPrice, finalPrice: originalPrice - discountAmount, discountAmount, discountPercentage, hasDiscount, expiresAt };
}

export type OptionPrice = ReturnType<typeof calculateOptionPrice>;
