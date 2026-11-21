import 'server-only';

import connectDB from '@/lib/mongodb';
import ProductModel from '@/models/Product';
import { adminCategories } from '@/data/admin-categories';
import type { Product } from '@/data/types';

import { calculateOptionPrice, type IOptionDiscount } from '@/utils/option-pricing';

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

export type ProductCatalogOptions = {
  categories?: string[];
  search?: string;
  minimumPrice?: number;
  maximumPrice?: number;
  sort?: 'default' | 'newest' | 'price-asc' | 'price-desc' | 'name-asc' | 'name-desc';
  page?: number;
  pageSize?: number;
};

export type ProductCatalogResult = {
  products: StorefrontProduct[];
  total: number;
  page: number;
  pageCount: number;
  minimumAvailablePrice: number;
  maximumAvailablePrice: number;
};

export function productSlug(value: string) {
  return value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

type StorefrontRecord = {
  _id: unknown;
  sku: string;
  name?: { en: string; ar: string };
  description: { en: string; ar: string };
  category: { en: string; ar: string };
  optionDiscounts?: Map<string, IOptionDiscount> | Record<string, IOptionDiscount>;
  available_options: Map<string, number> | Record<string, number>;
  product_image_urls: string[];
  additional_notes?: { en?: string; ar?: string };
  availability: boolean;
  featured: boolean;
};

function mapStorefrontRecord(record: StorefrontRecord, now = Date.now()): StorefrontProduct {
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
    notes: record.additional_notes ? { en: record.additional_notes.en ?? '', ar: record.additional_notes.ar ?? '' } : undefined,
    availability: record.availability,
    featured: record.featured,
  };
}

export async function getStorefrontProducts(featuredOnly = false, limit?: number, search?: string): Promise<StorefrontProduct[]> {
  await connectDB();
  const term = search?.trim();
  const pattern = term ? new RegExp(escapeRegExp(term), 'i') : undefined;
  const query = ProductModel.find({
    status: { $ne: false },
    ...(featuredOnly ? { featured: true } : {}),
    ...(pattern ? { $or: [{ 'name.en': pattern }, { 'name.ar': pattern }, { 'description.en': pattern }, { 'description.ar': pattern }, { 'category.en': pattern }, { 'category.ar': pattern }] } : {}),
  }).sort({ createdAt: -1 });
  if (limit !== undefined) query.limit(limit);
  const records = await query.lean();
  return records.map((record) => mapStorefrontRecord(record as StorefrontRecord));
}

export async function getProductCatalog(options: ProductCatalogOptions = {}): Promise<ProductCatalogResult> {
  await connectDB();
  const pageSize = Math.min(48, Math.max(1, options.pageSize ?? 24));
  const requestedPage = Math.max(1, options.page ?? 1);
  const selectedCategoryNames = (options.categories ?? [])
    .map((slug) => adminCategories.find((category) => category.slug === slug)?.name.en)
    .filter((name): name is string => Boolean(name));
  const term = options.search?.trim();
  const pattern = term ? new RegExp(escapeRegExp(term), 'i') : undefined;
  const baseMatch = {
    status: { $ne: false },
    ...(selectedCategoryNames.length ? { 'category.en': { $in: selectedCategoryNames } } : {}),
    ...(pattern ? { $or: [{ 'name.en': pattern }, { 'name.ar': pattern }, { 'description.en': pattern }, { 'description.ar': pattern }, { 'category.en': pattern }, { 'category.ar': pattern }] } : {}),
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
  const sort = options.sort ?? 'default';
  const sortStage: Record<string, 1 | -1> = sort === 'price-asc' ? { _catalogPrice: 1, _id: 1 }
    : sort === 'price-desc' ? { _catalogMaximumPrice: -1, _id: 1 }
      : sort === 'name-asc' ? { 'name.en': 1, _id: 1 }
        : sort === 'name-desc' ? { 'name.en': -1, _id: 1 }
          : { createdAt: -1, _id: -1 };

  const now = new Date();
  // Price filtering and sorting happen before pagination. Decimal128 keeps the
  // half-up calculation exact even at the largest supported integer price.
  const regularPrice = { $toDecimal: { $toLong: '$$option.v' } };
  const percentageProduct = { $multiply: [regularPrice, '$$d.v.percentage'] };
  const discountAmount = { $floor: { $divide: [{ $add: [percentageProduct, 50] }, 100] } };
  const catalogOptions = {
    $map: {
      input: { $objectToArray: '$available_options' }, as: 'option',
      in: {
        k: '$$option.k',
        v: { $let: {
          vars: { d: { $arrayElemAt: [{ $filter: {
            input: { $objectToArray: { $ifNull: ['$optionDiscounts', {}] } },
            as: 'discount', cond: { $eq: ['$$discount.k', '$$option.k'] },
          } }, 0] } },
          in: { $cond: [
            { $and: [
              { $eq: ['$$d.v.isActive', true] },
              { $or: [{ $eq: [{ $ifNull: ['$$d.v.expiresAt', null] }, null] }, { $gt: ['$$d.v.expiresAt', now] }] },
            ] },
            { $toDouble: { $subtract: [regularPrice, discountAmount] } },
            '$$option.v',
          ] },
        } },
      },
    },
  };
  const [result] = await ProductModel.aggregate([
    { $match: baseMatch },
    { $set: { _catalogOptions: catalogOptions } },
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
    products: (result?.products ?? []).map((record: StorefrontRecord) => mapStorefrontRecord(record, now.getTime())),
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
