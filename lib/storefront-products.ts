import 'server-only';

import connectDB, { withDatabaseFallback } from '@/lib/mongodb';
import ProductModel from '@/models/Product';
import { resolveProductCategory } from '@/lib/category-data';
import { getCategories } from '@/lib/category-data';
import type { StorefrontProduct } from '@/data/types';
import { findCatalogSort, type ProductCatalogOptions, type ProductCatalogResult, type SortOrder } from '@/data/product-catalog';
import { effectiveCatalogOptions } from '@/lib/catalog-option-pricing';
import { mapStorefrontRecord, type StorefrontRecord } from '@/lib/storefront-product-record';
import { publicProductVisibility } from '@/lib/public-product-visibility';
import { Types } from 'mongoose';
import type { ManagedCategory } from '@/data/category';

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

function productSearchFilter(search: string | undefined, categories: ManagedCategory[]) {
  const term = search?.trim();
  if (!term) return {};
  const pattern = new RegExp(escapeRegExp(term), 'i');
  return {
    $or: [
      { 'name.en': pattern }, { 'name.ar': pattern },
      { 'description.en': pattern }, { 'description.ar': pattern },
      { 'category.en': pattern }, { 'category.ar': pattern },
      { categoryId: { $in: categories.filter(category => pattern.test(category.name.en) || pattern.test(category.name.ar))
        .map(category => new Types.ObjectId(category._id)) } },
    ],
  };
}

export async function getStorefrontProducts(featuredOnly = false, limit?: number, search?: string, availableOnly = false): Promise<StorefrontProduct[]> {
  return withDatabaseFallback(async () => {
    await connectDB();
    const categories = await getCategories();
    const query = ProductModel.find({
      ...publicProductVisibility,
      ...(featuredOnly ? { featured: true } : {}),
      ...(availableOnly ? { availability: true } : {}),
      ...productSearchFilter(search, categories),
    }).sort({ createdAt: -1 });
    if (limit !== undefined) query.limit(limit);
    const records = await query.lean();
    return records.map((record) => mapStorefrontRecord(resolveProductCategory(record, categories)));
  }, [], 'getStorefrontProducts');
}

export async function getProductCatalog(options: ProductCatalogOptions = {}): Promise<ProductCatalogResult> {
  const emptyCatalog: ProductCatalogResult = {
    products: [],
    total: 0,
    page: 1,
    pageCount: 1,
    minimumAvailablePrice: 0,
    maximumAvailablePrice: 0,
  };

  return withDatabaseFallback(async () => {
    await connectDB();
  const rawPageSize = Number.isFinite(options.pageSize) ? Math.trunc(options.pageSize!) : 24;
  const rawPage = Number.isFinite(options.page) ? Math.trunc(options.page!) : 1;
  const pageSize = Math.min(48, Math.max(1, rawPageSize));
  const requestedPage = Math.max(1, rawPage);
  const categories = await getCategories();
  const requestedCategories = options.categories ?? [];
  const selectedCategories = categories.filter(category => requestedCategories.includes(category.slug));
  if (requestedCategories.length > 0 && selectedCategories.length === 0) {
    return {
      products: [],
      total: 0,
      page: 1,
      pageCount: 1,
      minimumAvailablePrice: 0,
      maximumAvailablePrice: 0,
    };
  }
  const baseMatch = {
    ...publicProductVisibility,
    ...(options.availableOnly ? { availability: true } : {}),
    ...(selectedCategories.length ? { $and: [{ $or: [
      { categoryId: { $in: selectedCategories.map(category => new Types.ObjectId(category._id)) } },
      { categoryId: { $exists: false }, 'category.en': { $in: selectedCategories.map(category => category.name.en) } },
    ] }] } : {}),
    ...productSearchFilter(options.search, categories),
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
  const basePipeline = [
    { $match: baseMatch },
    { $set: { _catalogOptions: effectiveCatalogOptions(now) } },
    { $set: {
      _catalogPrice: { $ifNull: [{ $min: '$_catalogOptions.v' }, 0] },
      _catalogMaximumPrice: { $ifNull: [{ $max: '$_catalogOptions.v' }, 0] },
    } },
  ];
  const [result] = await ProductModel.aggregate<CatalogFacet>([
    ...basePipeline,
    { $facet: {
      products: [...priceStages, { $sort: sortStage }, { $skip: (requestedPage - 1) * pageSize }, { $limit: pageSize }],
      total: [...priceStages, { $count: 'value' }],
      bounds: [{ $group: { _id: null, minimum: { $min: '$_catalogPrice' }, maximum: { $max: '$_catalogMaximumPrice' } } }],
    } },
  ]);
  const total = result?.total?.[0]?.value ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const clampedPage = Math.min(requestedPage, pageCount);
  const records = requestedPage > pageCount && total > 0
    ? await ProductModel.aggregate<StorefrontRecord>([
        ...basePipeline,
        ...priceStages,
        { $sort: sortStage },
        { $skip: (clampedPage - 1) * pageSize },
        { $limit: pageSize },
      ])
    : (result?.products ?? []);

    return {
      products: records.map((record) => mapStorefrontRecord(resolveProductCategory(record, categories), now.getTime())),
      total,
      page: clampedPage,
      pageCount,
      minimumAvailablePrice: result?.bounds?.[0]?.minimum ?? 0,
      maximumAvailablePrice: result?.bounds?.[0]?.maximum ?? 0,
    };
  }, emptyCatalog, 'getProductCatalog');
}

export function storefrontProductPath(product: StorefrontProduct, locale: string) {
  return `/${locale}/${product.categorySlug}/${product.slug}`;
}
