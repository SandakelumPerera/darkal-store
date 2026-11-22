import 'server-only';

import { adminCategories } from '@/data/admin-categories';
import type { LocalizedText, StorefrontProduct } from '@/data/types';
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
  optionDiscounts?: Map<string, IOptionDiscount> | Record<string, IOptionDiscount> | null;
  available_options: Map<string, number> | Record<string, number>;
  product_image_urls: string[];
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
  const categorySlug = adminCategories.find((category) => category.name.en === record.category.en)?.slug ?? productSlug(record.category.en);
  return {
    _id: String(record._id),
    sku: record.sku,
    name: { en: name.en, ar: name.ar },
    description: { en: record.description.en, ar: record.description.ar },
    category: { en: record.category.en, ar: record.category.ar },
    categorySlug,
    slug: productSlug(name.en),
    images: [...record.product_image_urls],
    image: record.product_image_urls[0] ?? '',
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
