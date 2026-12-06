import { revalidateTag } from 'next/cache';
import { createHash } from 'node:crypto';

export const cacheTags = {
  categories: 'categories', catalog: 'catalog', offers: 'offers', discounts: 'discounts', delivery: 'delivery',
  adminProducts: 'admin-products', adminOffers: 'admin-offers', adminDiscounts: 'admin-discounts',
} as const;

export type CacheMutation = 'category' | 'product' | 'offer' | 'discount' | 'delivery';
export function adminCacheScope(request: Request) {
  // The route authenticates first. A digest partitions cached admin DTOs by
  // session without storing the cookie value in the cache key.
  return createHash('sha256').update(request.headers.get('cookie') ?? '').digest('hex');
}
export function tagsForMutation(kind: CacheMutation) {
  switch (kind) {
    case 'category': return [cacheTags.categories, cacheTags.catalog, cacheTags.adminProducts];
    case 'product': return [cacheTags.catalog, cacheTags.offers, cacheTags.adminProducts, cacheTags.adminOffers];
    case 'offer': return [cacheTags.offers, cacheTags.adminOffers];
    case 'discount': return [cacheTags.discounts, cacheTags.adminDiscounts];
    case 'delivery': return [cacheTags.delivery];
  }
}

export function invalidateCache(kind: CacheMutation) {
  for (const tag of tagsForMutation(kind)) revalidateTag(tag, { expire: 0 });
}
