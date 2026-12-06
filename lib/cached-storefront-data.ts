import 'server-only';
import { cacheLife, cacheTag } from 'next/cache';
import { getStorefrontProducts, getProductCatalog } from '@/lib/storefront-products';
import type { ProductCatalogOptions } from '@/data/product-catalog';
import { getOffers } from '@/data/offers';
import { getPublicDiscountCodes } from '@/data/public-discount-codes';
import { loadPublicDeliveryData } from '@/lib/delivery-data';
import { cacheTags } from '@/lib/cache-tags';

export async function cachedStorefrontProducts(featuredOnly = false, limit?: number, search?: string) {
  'use cache';
  cacheTag(cacheTags.catalog);
  cacheLife({ stale: 30, revalidate: 30, expire: 90 });
  return getStorefrontProducts(featuredOnly, limit, search);
}
export async function cachedProductCatalog(options: ProductCatalogOptions = {}) {
  'use cache';
  cacheTag(cacheTags.catalog);
  cacheLife({ stale: 30, revalidate: 30, expire: 90 });
  return getProductCatalog(options);
}
async function readCachedOffers() {
  'use cache';
  cacheTag(cacheTags.offers);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });
  return getOffers();
}
export async function cachedOffers() {
  const now = Date.now();
  return (await readCachedOffers()).filter(offer => !offer.expiresAt || Date.parse(offer.expiresAt) > now);
}
async function readCachedPublicDiscountCodes() {
  'use cache';
  cacheTag(cacheTags.discounts);
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });
  return getPublicDiscountCodes();
}
export async function cachedPublicDiscountCodes() {
  const now = Date.now();
  return (await readCachedPublicDiscountCodes()).filter(code => Date.parse(code.expiresAt) > now);
}
export async function cachedPublicDeliveryData() {
  'use cache';
  cacheTag(cacheTags.delivery);
  cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  return loadPublicDeliveryData();
}
