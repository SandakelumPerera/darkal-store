import type { CartQuotation } from '@/data/cart-quotation';
import type { BilingualText, DeliverySettingsValues } from '@/data/delivery';

export type QuotedFulfillment = {
  method: 'DELIVERY';
  city: { identifier: string; name: BilingualText };
  deliveryFeeFils: number;
  freeDeliveryEligible: boolean;
} | {
  method: 'PICKUP';
  city: null;
  deliveryFeeFils: 0;
  freeDeliveryEligible: false;
  pickupLocation: DeliverySettingsValues['pickupLocation'];
};

export type FulfilledCartPricing = CartQuotation & {
  // Null only when a pre-discount aggregate cannot be represented as a safe integer.
  originalMerchandiseTotalFils: number | null;
  merchandiseSavingsFils: number | null;
  fulfillment: QuotedFulfillment;
  finalPayableTotalFils: number;
};

export type QuoteAcknowledgment = {
  token: string;
  issuedAt: number;
  expiresAt: number;
};

export type FulfilledCartQuotation = FulfilledCartPricing & { acknowledgment: QuoteAcknowledgment };
