import 'server-only';
import type { CartQuotation } from '@/data/cart-quotation';
import type { DeliverySelection } from '@/data/delivery';
import type { FulfilledCartPricing } from '@/data/cart-fulfillment';
import { resolveDelivery } from '@/lib/delivery-service';
import { DeliveryError } from '@/lib/delivery-validation';
import { CartQuotationError } from '@/lib/cart-validation';
import { safeCartAmount } from '@/lib/cart-pricing-lines';

export async function addCartFulfillment(
  quotation: CartQuotation, selection: DeliverySelection,
): Promise<FulfilledCartPricing> {
  try {
    const delivery = await resolveDelivery(selection, quotation.finalMerchandiseTotalFils);
    const original = quotation.items.reduce(
      (total, line) => total + BigInt(line.originalUnitPriceFils) * BigInt(line.quantity), BigInt(0),
    );
    const representable = original <= BigInt(Number.MAX_SAFE_INTEGER);
    const originalMerchandiseTotalFils = representable ? Number(original) : null;
    return {
      ...quotation,
      originalMerchandiseTotalFils,
      merchandiseSavingsFils: originalMerchandiseTotalFils === null
        ? null : originalMerchandiseTotalFils - quotation.finalMerchandiseTotalFils,
      fulfillment: delivery.method === 'PICKUP'
        ? {
          method: 'PICKUP', city: null, deliveryFeeFils: 0, freeDeliveryEligible: false,
          pickupLocation: delivery.pickupLocation,
        }
        : {
          method: 'DELIVERY', city: delivery.city,
          deliveryFeeFils: delivery.feeFils, freeDeliveryEligible: delivery.freeDeliveryApplied,
        },
      finalPayableTotalFils: safeCartAmount(quotation.finalMerchandiseTotalFils + delivery.feeFils),
    };
  } catch (error) {
    if (!(error instanceof DeliveryError)) throw error;
    const field = error.code === 'cityUnavailable' ? 'cityIdentifier'
      : error.code === 'pickupDisabled' ? 'method' : undefined;
    throw new CartQuotationError(error.code, 'Selected fulfillment is unavailable or invalid.',
      field ? ['fulfillment', field] : ['fulfillment'], error.status === 400 ? 422 : error.status);
  }
}
