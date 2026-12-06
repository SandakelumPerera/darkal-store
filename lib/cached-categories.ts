import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getCategories } from '@/lib/category-data';
import { cacheTags } from '@/lib/cache-tags';

export async function cachedCategories() {
  'use cache';
  cacheTag(cacheTags.categories);
  cacheLife({ stale: 60, revalidate: 300, expire: 900 });
  return getCategories();
}
