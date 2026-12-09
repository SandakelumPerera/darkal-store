import 'server-only';
import { cache } from 'react';
import Category from '@/models/Category';
import connectDB from '@/lib/mongodb';
import type { ManagedCategory } from '@/data/category';

// React request memoization shares the layout, catalog and navigation read.
// Persistent caching and invalidation are deliberately left to the next phase.
export const getCategories = cache(async (): Promise<ManagedCategory[]> => {
  await connectDB();
  const rows = await Category.find({ deleted: { $ne: true } }).sort({ sortOrder: 1, 'name.en': 1, _id: 1 }).lean();
  return rows.map(row => ({ _id: String(row._id), slug: row.slug, code: row.code,
    name: { en: row.name?.en ?? '', ar: row.name?.ar ?? '' }, image: row.image?.url ?? '',
    imageBlurDataURL: row.image?.blurDataURL, enabled: row.enabled, sortOrder: row.sortOrder }));
});

export async function getAdminCategory(slug: string) {
  return (await getCategories()).find(category => category.slug === slug);
}

export function resolveProductCategory<T extends { categoryId?: unknown; category: { en: string; ar: string } }>(product: T, categories: ManagedCategory[]) {
  const category = product.categoryId
    ? categories.find(category => category._id === String(product.categoryId))
    : categories.find(category => category.name.en === product.category.en && category.name.ar === product.category.ar);
  return { ...product, ...(category ? { category: category.name, categorySlug: category.slug } : {}) };
}
