import 'server-only';


import type { LocalizedText, StorefrontProduct } from '@/data/types';
import { productImage, type CatalogImage } from '@/data/product-images';
import { calculateOptionPrice, type IOptionDiscount } from '@/utils/option-pricing';

export function productSlug(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

export type StorefrontRecord = {
  _id: unknown;
  sku: string;
  name?: LocalizedText;
  description: LocalizedText;
  category: LocalizedText;
  categoryId?: unknown;
  categorySlug?: string;
  optionDiscounts?: Map<string, IOptionDiscount> | Record<string, IOptionDiscount> | null;
  available_options: Map<string, number> | Record<string, number>;
  image?: CatalogImage;
  images?: CatalogImage[] | null;
  additional_notes?: { en?: string; ar?: string } | string | null;
  availability: boolean;
  featured: boolean;
};

function storefrontNotes(notes: StorefrontRecord['additional_notes']) {
  if (!notes) return undefined;
  // Legacy string notes have no localized fields on the storefront.
  if (typeof notes === 'string') return { en: '', ar: '' };
  return { en: notes.en ?? '', ar: notes.ar ?? '' };
}

export function mapStorefrontRecord(record: StorefrontRecord, now = Date.now()): StorefrontProduct {
  const name = record.name ?? record.description;
  const options = record.available_options instanceof Map
    ? [...record.available_options.entries()]
    : Object.entries(record.available_options);
  const optionPricing = Object.fromEntries(options.map(([key, price]) => {
    const discounts = record.optionDiscounts;
    const discount = discounts instanceof Map ? discounts.get(key) : discounts?.[key];
    return [key, calculateOptionPrice(price, discount, now)] as const;
  }));
  const first = options[0];
  const categorySlug = record.categorySlug ?? productSlug(record.category.en);
  const image = productImage(record);
  return {
    _id: String(record._id),
    sku: record.sku,
    name: { en: name.en, ar: name.ar },
    description: { en: record.description.en, ar: record.description.ar },
    category: { en: record.category.en, ar: record.category.ar },
    categorySlug,
    slug: productSlug(name.en),
    image: image?.url ?? '',
    imageBlurDataURL: image?.blurDataURL,
    priceMinor: first ? optionPricing[first[0]].finalPrice : 0,
    currency: 'JOD',
    unit: first ? { en: first[0], ar: first[0] } : undefined,
    optionPricing,
    options: options.map(([key]) => [key, optionPricing[key].finalPrice]),
    notes: storefrontNotes(record.additional_notes),
    availability: record.availability,
    featured: record.featured,
  };
}
