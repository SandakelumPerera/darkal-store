import type { LocalizedText } from '@/data/types';

export const maxBundleLines = 100;
export const maxOfferImageBytes = 4 * 1024 * 1024;
export const offerCodePattern = /^OFF-\d{4,16}$/;
export const offerStatuses = ['active', 'scheduled', 'inactive', 'expired', 'unavailable'] as const;

export function offerImageUrl(code: string) {
  return `/uploads/offers/${code}-img.jpg`;
}

export type BundleItem = { productId: string; optionKey: string; quantity: number };

export type BundleOfferValues = {
  title: LocalizedText;
  description: LocalizedText;
  items: BundleItem[];
  discountFils: number;
  startsAt?: string | null;
  expiresAt: string | null;
  isActive: boolean;
};

export type BundlePricingProduct = {
  availability: boolean;
  status?: boolean;
  available_options: Record<string, number>;
};

export type BundlePricingIssue = 'unitsRequired' | 'quantityInvalid' | 'productMissing' | 'productUnavailable'
  | 'optionInvalid' | 'totalInvalid' | 'discountInvalid' | 'discountTooLarge';

export type BundlePricing = { regularFils: number; finalFils: number; issue?: never }
  | { issue: BundlePricingIssue; regularFils?: number; finalFils?: never };

export type AdminBundleOffer = BundleOfferValues & {
  type: 'bundle';
  _id: string;
  code: string;
  imageUrl: string;
  updatedAt: string;
  pricing: BundlePricing;
};

export function bundleOfferStatus(offer: Pick<AdminBundleOffer, 'isActive' | 'startsAt' | 'expiresAt' | 'pricing'>, now: number) {
  if (!offer.isActive) return 'inactive';
  if (offer.startsAt && Date.parse(offer.startsAt) > now) return 'scheduled';
  if (offer.expiresAt && Date.parse(offer.expiresAt) <= now) return 'expired';
  return offer.pricing.issue ? 'unavailable' : 'active';
}
