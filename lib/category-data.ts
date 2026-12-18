import 'server-only';
import Category from '@/models/Category';
import connectDB, { withDatabaseFallback } from '@/lib/mongodb';
import type { ManagedCategory } from '@/data/category';

export async function getCategories(): Promise<ManagedCategory[]> {
  return withDatabaseFallback(async () => {
    await connectDB();
    const rows = await Category.find({ deleted: { $ne: true } }).sort({ 'name.en': 1, _id: 1 }).lean();
    return rows.map(row => ({ _id: String(row._id), slug: row.slug, code: row.code,
      name: { en: row.name?.en ?? '', ar: row.name?.ar ?? '' }, image: row.image?.url ?? '',
      imageBlurDataURL: row.image?.blurDataURL, enabled: row.enabled }));
  }, [], 'getCategories');
}

export async function getAdminCategory(slug: string) {
  return (await getCategories()).find(category => category.slug === slug);
}

export function resolveProductCategory<T extends { categoryId?: unknown; category: { en: string; ar: string } }>(product: T, categories: ManagedCategory[]) {
  const category = product.categoryId
    ? categories.find(category => category._id === String(product.categoryId))
    : categories.find(category => category.name.en === product.category.en && category.name.ar === product.category.ar);
  return { ...product, ...(category ? { category: category.name, categorySlug: category.slug } : {}) };
}
