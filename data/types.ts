import type { OptionPrice } from '@/utils/option-pricing';

// JSON-safe records shaped like database/API responses. Money is in JOD fils.
export type LocalizedText = { en: string; ar: string };
export type ObjectId = string;

export type Product = {
  _id: ObjectId;
  name: LocalizedText;
  image: string;
  priceMinor: number;
  optionPricing?: Record<string, OptionPrice>;
  options?: [string, number][];
  currency: 'JOD';
  unit?: LocalizedText;
  featured?: boolean;
};

export type OfferItemRecord = { productId: ObjectId; quantity: number };
export type OfferRecord = {
  _id: ObjectId;
  title: LocalizedText;
  description: LocalizedText;
  productImage: string;
  discountPercentage: number;
  active: boolean;
} & (
  | { type: 'single'; items: [OfferItemRecord] }
  | { type: 'bundle'; items: [OfferItemRecord, OfferItemRecord, ...OfferItemRecord[]] }
);

export type Offer = Omit<OfferRecord, 'items'> & {
  items: { product: Product; quantity: number }[];
};
