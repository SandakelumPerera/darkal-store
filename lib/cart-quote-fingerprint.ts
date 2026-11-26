import 'server-only';
import { createHash } from 'node:crypto';
import type { FulfilledCartPricing } from '@/data/cart-fulfillment';

// Explicit, versioned monetary/selection snapshot. Presentation and acknowledgment timestamps
// are intentionally excluded; catalog/city renames must not invalidate an unchanged price.
export function cartQuoteFingerprint(quote: FulfilledCartPricing) {
  const snapshot = {
    version: 1,
    items: quote.items.map((line) => ({
      selection: line.type === 'product'
        ? ['product', line.productId, line.optionKey, line.quantity]
        : ['bundle', line.offerId, line.quantity],
      originalUnitPriceFils: line.originalUnitPriceFils,
      effectiveUnitPriceFils: line.effectiveUnitPriceFils,
      lineTotalFils: line.lineTotalFils,
      discount: line.discount && [
        line.discount.type, line.discount.amountFils, line.discount.percentage ?? null, line.discount.expiresAt,
      ],
      options: line.options.map((option) => [
        option.productId, option.optionKey, option.quantity, option.originalUnitPriceFils,
      ]),
    })),
    originalMerchandiseTotalFils: quote.originalMerchandiseTotalFils,
    merchandiseSubtotalFils: quote.merchandiseSubtotalFils,
    appliedDiscountCode: quote.appliedDiscountCode && [
      quote.appliedDiscountCode.code, quote.appliedDiscountCode.type,
      quote.appliedDiscountCode.value, quote.appliedDiscountCode.discountAmountFils,
    ],
    pendingDiscountCode: quote.pendingDiscountCode && [
      quote.pendingDiscountCode.code, quote.pendingDiscountCode.type, quote.pendingDiscountCode.value,
      quote.pendingDiscountCode.minimumSubtotalFils, quote.pendingDiscountCode.remainingSubtotalFils,
    ],
    discountAmountFils: quote.discountAmountFils,
    finalMerchandiseTotalFils: quote.finalMerchandiseTotalFils,
    merchandiseSavingsFils: quote.merchandiseSavingsFils,
    fulfillment: [
      quote.fulfillment.method, quote.fulfillment.city?.identifier ?? null,
      quote.fulfillment.deliveryFeeFils, quote.fulfillment.freeDeliveryEligible,
    ],
    pickupLocation: quote.fulfillment.method === 'PICKUP' ? [
      quote.fulfillment.pickupLocation.name.en, quote.fulfillment.pickupLocation.name.ar,
      quote.fulfillment.pickupLocation.address.en, quote.fulfillment.pickupLocation.address.ar,
      quote.fulfillment.pickupLocation.instructions.en, quote.fulfillment.pickupLocation.instructions.ar,
    ] : null,
    finalPayableTotalFils: quote.finalPayableTotalFils,
    currency: quote.currency,
  };
  return createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');
}
