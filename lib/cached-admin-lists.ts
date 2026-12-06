import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import type { AdminListQuery } from '@/data/admin-page';
import { listAdminProducts } from '@/lib/admin-product-data';
import { listDiscountCodes } from '@/lib/admin-discount-code-data';
import { listBundleOffers } from '@/lib/admin-bundle-offer-data';
import { cacheTags } from '@/lib/cache-tags';

// Call only after route authentication. The scope partitions entries by session.
export async function cachedAdminProducts(query: AdminListQuery, _scope: string) {
  'use cache';
  cacheTag(cacheTags.adminProducts);
  cacheLife({ stale: 30, revalidate: 60, expire: 120 });
  return listAdminProducts(query);
}
export async function cachedAdminDiscountCodes(_scope: string) {
  'use cache';
  cacheTag(cacheTags.adminDiscounts);
  cacheLife({ stale: 30, revalidate: 60, expire: 120 });
  return listDiscountCodes();
}
export async function cachedAdminOffers(_scope: string) {
  'use cache';
  cacheTag(cacheTags.adminOffers);
  cacheLife({ stale: 30, revalidate: 60, expire: 120 });
  return listBundleOffers();
}
