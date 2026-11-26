import 'server-only';

import type { CartPricingData, CartQuotation, CartQuotationRequest } from '@/data/cart-quotation';
import type { FulfilledCartQuotation } from '@/data/cart-fulfillment';
import { CartQuotationError, parseCartQuotation } from '@/lib/cart-validation';
import { evaluateCartDiscount } from '@/lib/cart-discount';
import { priceCartLine, safeCartAmount } from '@/lib/cart-pricing-lines';

// Pure calculation over authoritative snapshots; no client price fields are used.
export function calculateCartQuotation(
  request: CartQuotationRequest, data: CartPricingData, now = Date.now(),
): CartQuotation {
  const validated = parseCartQuotation(request);
  const items = validated.items.map((item, index) => priceCartLine(item, data, index, now));
  const merchandiseSubtotalFils = items.reduce((sum, item) => safeCartAmount(sum + item.lineTotalFils), 0);
  if (merchandiseSubtotalFils <= 0) throw new CartQuotationError('totalInvalid', 'Merchandise total must be positive.');
  const discount = validated.discountCode
    ? evaluateCartDiscount(data.discountCode, merchandiseSubtotalFils, now) : null;
  const pendingDiscountCode = discount && !discount.eligible
    ? {
      code: discount.code, type: discount.type, value: discount.value,
      minimumSubtotalFils: discount.minimumSubtotalFils,
      remainingSubtotalFils: discount.remainingSubtotalFils,
    } : null;
  const appliedDiscountCode = discount?.eligible
    ? {
      code: discount.code, type: discount.type, value: discount.value,
      discountAmountFils: discount.discountAmountFils,
    } : null;
  const discountAmountFils = appliedDiscountCode?.discountAmountFils ?? 0;
  return {
    items, merchandiseSubtotalFils, appliedDiscountCode, pendingDiscountCode, discountAmountFils,
    finalMerchandiseTotalFils: merchandiseSubtotalFils - discountAmountFils, currency: 'JOD',
  };
}

// Checkout must call this again, never trust a prior quotation or a browser total.
export async function quoteCart(input: unknown): Promise<CartQuotation | FulfilledCartQuotation> {
  const request = parseCartQuotation(input);
  // Keep signing configuration and delivery reads out of the legacy cart-only path.
  const acknowledgment = request.fulfillment ? await import('@/lib/cart-quote-acknowledgment') : null;
  const claims = request.acknowledgment && acknowledgment
    ? acknowledgment.readQuoteAcknowledgment(request.acknowledgment) : null;
  const { loadCartPricingData } = await import('@/lib/cart-pricing-data');
  const data = await loadCartPricingData(request);
  const quotation = calculateCartQuotation(request, data);
  if (!request.fulfillment || !acknowledgment) return quotation;
  const { addCartFulfillment } = await import('@/lib/cart-fulfillment');
  const fulfilled = await addCartFulfillment(quotation, request.fulfillment);
  if (claims) acknowledgment.assertQuoteAcknowledged(claims, fulfilled);
  return { ...fulfilled, acknowledgment: acknowledgment.issueQuoteAcknowledgment(fulfilled) };
}
