import 'server-only';

import { maxBundleLines } from '@/data/bundle-offer';
import type { CartPricingData, CartQuotationRequest, QuotedLine } from '@/data/cart-quotation';
import { CartQuotationError } from '@/lib/cart-validation';
import { calculateBundlePrice } from '@/utils/bundle-pricing';
import { calculateOptionPrice } from '@/utils/option-pricing';

export function safeCartAmount(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new CartQuotationError('totalInvalid', 'Cart amounts must be safe integer JOD fils.');
  }
  return value;
}

function originalLineTotal(unitPrice: number, quantity: number) {
  const total = unitPrice * quantity;
  // A discounted payable line can be safe even if its original total overflows.
  return Number.isSafeInteger(total) ? total : undefined;
}

export function priceCartLine(
  selection: CartQuotationRequest['items'][number], data: CartPricingData, index: number, now: number,
): QuotedLine {
  function reject(code: string, message: string): never {
    throw new CartQuotationError(code, message, ['items', index]);
  }
  if (selection.type === 'product') {
    const product = data.products.get(selection.productId);
    if (!product) reject('productMissing', 'Product no longer exists.');
    if (product.availability !== true || product.status !== true) reject('productUnavailable', 'Product is unavailable.');
    if (!Object.hasOwn(product.available_options, selection.optionKey)) reject('optionInvalid', 'Selected option no longer exists.');
    const original = product.available_options[selection.optionKey];
    if (!Number.isSafeInteger(original) || original < 0) reject('priceInvalid', 'Selected option has an invalid price.');
    const discounts = product.optionDiscounts;
    const discount = discounts && Object.hasOwn(discounts, selection.optionKey) ? discounts[selection.optionKey] : undefined;
    const price = calculateOptionPrice(original, discount, now);
    return {
      ...selection, presentation: product.presentation, originalUnitPriceFils: original, effectiveUnitPriceFils: price.finalPrice,
      discount: price.hasDiscount ? {
        type: 'option', amountFils: price.discountAmount, percentage: price.discountPercentage, expiresAt: price.expiresAt,
      } : null,
      lineTotalFils: safeCartAmount(price.finalPrice * selection.quantity),
      originalLineTotalFils: originalLineTotal(original, selection.quantity),
      options: [{ productId: selection.productId, optionKey: selection.optionKey, quantity: 1, originalUnitPriceFils: original }],
    };
  }

  const offer = data.offers.get(selection.offerId);
  if (!offer) reject('offerMissing', 'Bundle offer no longer exists.');
  if (offer.isActive !== true) reject('offerUnavailable', 'Bundle offer is unavailable.');
  if (offer.startsAt && (!Number.isFinite(offer.startsAt.getTime()) || offer.startsAt.getTime() > now)) {
    reject('offerUnavailable', 'Bundle offer has not started.');
  }
  const expiry = offer.expiresAt?.getTime() ?? null;
  if (expiry !== null && (!Number.isFinite(expiry) || expiry <= now)) reject('offerExpired', 'Bundle offer has expired.');
  if (!offer.items.length || offer.items.length > maxBundleLines) reject('offerInvalid', 'Bundle definition is invalid.');
  for (const item of offer.items) {
    const product = data.products.get(item.productId);
    if (product && (product.availability !== true || product.status !== true)) reject('productUnavailable', 'Bundle product is unavailable.');
  }
  const price = calculateBundlePrice(offer.items, offer.discountFils, data.products);
  if (price.issue) reject(price.issue, 'Bundle selections or pricing are no longer valid.');
  return {
    ...selection, presentation: offer.presentation, originalUnitPriceFils: price.regularFils, effectiveUnitPriceFils: price.finalFils,
    discount: { type: 'bundle', amountFils: offer.discountFils, expiresAt: expiry },
    lineTotalFils: safeCartAmount(price.finalFils * selection.quantity),
    originalLineTotalFils: originalLineTotal(price.regularFils, selection.quantity),
    options: offer.items.map((item) => ({
      ...item, name: data.products.get(item.productId)!.presentation?.name,
      originalUnitPriceFils: data.products.get(item.productId)!.available_options[item.optionKey],
    })),
  };
}
