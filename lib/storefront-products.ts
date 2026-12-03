import 'server-only';

import connectDB from '@/lib/mongodb';
import ProductModel from '@/models/Product';
import { adminCategories } from '@/data/admin-categories';
import type { StorefrontProduct } from '@/data/types';
import { findCatalogSort, type ProductCatalogOptions, type ProductCatalogResult, type SortOrder } from '@/data/product-catalog';
import { effectiveCatalogOptions } from '@/lib/catalog-option-pricing';
import { mapStorefrontRecord, type StorefrontRecord } from '@/lib/storefront-product-record';
import { publicProductVisibility } from '@/lib/public-product-visibility';

export type { StorefrontProduct } from '@/data/types';
export type { ProductCatalogOptions, ProductCatalogResult } from '@/data/product-catalog';
export { productSlug } from '@/lib/storefront-product-record';

type CatalogFacet = {
  products: StorefrontRecord[];
  total: { value: number }[];
  bounds: { minimum: number; maximum: number }[];
};

const newestFirst = { createdAt: -1, _id: -1 } as const;
const catalogSortStages: Record<SortOrder, Record<string, 1 | -1>> = {
  default: newestFirst,
  newest: newestFirst,
  'price-asc': { _catalogPrice: 1, _id: 1 },
  'price-desc': { _catalogMaximumPrice: -1, _id: 1 },
  'name-asc': { 'name.en': 1, _id: 1 },
  'name-desc': { 'name.en': -1, _id: 1 },
};

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function productSearchFilter(search?: string) {
  const term = search?.trim();
  if (!term) return {};
  const pattern = new RegExp(escapeRegExp(term), 'i');
  return {
    $or: [
      { 'name.en': pattern }, { 'name.ar': pattern },
      { 'description.en': pattern }, { 'description.ar': pattern },
      { 'category.en': pattern }, { 'category.ar': pattern },
    ],
  };
}

export async function getStorefrontProducts(featuredOnly = false, limit?: number, search?: string): Promise<StorefrontProduct[]> {
  await connectDB();
  const query = ProductModel.find({
    ...publicProductVisibility,
    ...(featuredOnly ? { featured: true } : {}),
    ...productSearchFilter(search),
  }).sort({ createdAt: -1 });
  if (limit !== undefined) query.limit(limit);
  const records = await query.lean();
  return records.map((record) => mapStorefrontRecord(record));
}

export async function getProductCatalog(options: ProductCatalogOptions = {}): Promise<ProductCatalogResult> {
  await connectDB();
  const pageSize = Math.min(48, Math.max(1, options.pageSize ?? 24));
  const requestedPage = Math.max(1, options.page ?? 1);
  const selectedCategoryNames = (options.categories ?? [])
    .map((slug) => adminCategories.find((category) => category.slug === slug)?.name.en)
    .filter((name): name is string => Boolean(name));
  const baseMatch = {
    ...publicProductVisibility,
    ...(selectedCategoryNames.length ? { 'category.en': { $in: selectedCategoryNames } } : {}),
    ...productSearchFilter(options.search),
  };
  const priceMatch = {
    _catalogOptions: {
      $elemMatch: {
        v: {
          $gte: options.minimumPrice ?? 0,
          $lte: options.maximumPrice ?? Number.MAX_SAFE_INTEGER,
        },
      },
    },
  };
  const priceStages = options.minimumPrice !== undefined || options.maximumPrice !== undefined
    ? [{ $match: priceMatch }]
    : [];
  const sortStage = catalogSortStages[findCatalogSort(options.sort)?.value ?? 'default'];

  const now = new Date();
  const [result] = await ProductModel.aggregate<CatalogFacet>([
    { $match: baseMatch },
    { $set: { _catalogOptions: effectiveCatalogOptions(now) } },
    { $set: {
      _catalogPrice: { $ifNull: [{ $min: '$_catalogOptions.v' }, 0] },
      _catalogMaximumPrice: { $ifNull: [{ $max: '$_catalogOptions.v' }, 0] },
    } },
    { $facet: {
      products: [...priceStages, { $sort: sortStage }, { $skip: (requestedPage - 1) * pageSize }, { $limit: pageSize }],
      total: [...priceStages, { $count: 'value' }],
      bounds: [{ $group: { _id: null, minimum: { $min: '$_catalogPrice' }, maximum: { $max: '$_catalogMaximumPrice' } } }],
    } },
  ]);
  const total = result?.total?.[0]?.value ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));

  return {
    products: (result?.products ?? []).map((record) => mapStorefrontRecord(record, now.getTime())),
    total,
    page: Math.min(requestedPage, pageCount),
    pageCount,
    minimumAvailablePrice: result?.bounds?.[0]?.minimum ?? 0,
    maximumAvailablePrice: result?.bounds?.[0]?.maximum ?? 0,
  };
}

export function storefrontProductPath(product: StorefrontProduct, locale: string) {
  return `/${locale}/${product.categorySlug}/${product.slug}`;
}
