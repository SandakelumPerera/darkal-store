import type { BundleItem, BundlePricingProduct } from '@/data/bundle-offer';
import type { DiscountCodeType } from '@/data/discount-code';
import type { IOptionDiscount } from '@/utils/option-pricing';
import type { LocalizedText } from '@/data/types';
import type { DeliverySelection } from '@/data/delivery';

export type CartPresentation = { name?: LocalizedText; image?: string; category?: LocalizedText };

export type ProductSelection = { type: 'product'; productId: string; optionKey: string; quantity: number };
export type BundleSelection = { type: 'bundle'; offerId: string; quantity: number };
export type CartQuotationRequest = {
  items: (ProductSelection | BundleSelection)[];
  discountCode?: string;
  fulfillment?: DeliverySelection;
  acknowledgment?: string;
};

// Explicit snapshots keep database documents out of calculation and response contracts.
export type CartProduct = BundlePricingProduct & {
  optionDiscounts?: Record<string, IOptionDiscount>;
  presentation?: CartPresentation;
};
export type CartOffer = {
  startsAt?: Date | null;
  items: BundleItem[];
  discountFils: number;
  isActive: boolean;
  expiresAt: Date | null;
  presentation?: CartPresentation;
};
export type CartDiscountCode = {
  startsAt?: Date | null;
  code: string;
  type: DiscountCodeType;
  value: number;
  minimumSubtotalFils: number;
  isActive: boolean;
  expiresAt: Date;
};
export type CartPricingData = {
  products: ReadonlyMap<string, CartProduct>;
  offers: ReadonlyMap<string, CartOffer>;
  discountCode: CartDiscountCode | null;
};

export type QuotedOption = {
  name?: LocalizedText;
  productId: string;
  optionKey: string;
  quantity: number;
  originalUnitPriceFils: number;
};
export type QuotedLine = (ProductSelection | BundleSelection) & {
  presentation?: CartPresentation;
  originalLineTotalFils?: number;
  originalUnitPriceFils: number;
  effectiveUnitPriceFils: number;
  discount: {
    type: 'option' | 'bundle';
    amountFils: number;
    percentage?: number;
    expiresAt: number | null;
  } | null;
  lineTotalFils: number;
  // Bundle component quantities are per bundle, with no individual discounts.
  options: QuotedOption[];
};
export type CartQuotation = {
  items: QuotedLine[];
  merchandiseSubtotalFils: number;
  appliedDiscountCode: {
    code: string;
    type: DiscountCodeType;
    value: number;
    discountAmountFils: number;
  } | null;
  pendingDiscountCode: {
    code: string;
    type: DiscountCodeType;
    value: number;
    minimumSubtotalFils: number;
    remainingSubtotalFils: number;
  } | null;
  discountAmountFils: number;
  finalMerchandiseTotalFils: number;
  currency: 'JOD';
};
