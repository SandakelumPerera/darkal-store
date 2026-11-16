import 'server-only';

import connectDB from '@/lib/mongodb';
import ProductModel from '@/models/Product';
import { adminCategories } from '@/data/admin-categories';
import type { Product } from '@/data/types';

export type StorefrontProduct = Product & {
  sku: string;
  description: { en: string; ar: string };
  category: { en: string; ar: string };
  categorySlug: string;
  slug: string;
  images: string[];
  options: [string, number][];
  notes?: { en: string; ar: string };
  availability: boolean;
};

export function productSlug(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

export async function getStorefrontProducts(featuredOnly = false, limit?: number): Promise<StorefrontProduct[]> {
  await connectDB();
  const query = ProductModel.find({ status: { $ne: false }, ...(featuredOnly ? { featured: true } : {}) }).sort({ createdAt: -1 });
  if (limit !== undefined) query.limit(limit);
  const records = await query.lean();
  return records.map((record) => {
    const name = record.name ?? record.description;
    const options = Object.entries(record.available_options) as [string, number][];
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
      priceMinor: first?.[1] ?? 0,
      currency: 'JOD',
      unit: first ? { en: first[0], ar: first[0] } : undefined,
      options,
      notes: record.additional_notes ? { en: record.additional_notes.en, ar: record.additional_notes.ar } : undefined,
      availability: record.availability,
      featured: record.featured,
    };
  });
}

export function storefrontProductPath(product: StorefrontProduct, locale: string) {
  return `/${locale}/${product.categorySlug}/${product.slug}`;
}
