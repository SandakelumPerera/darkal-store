import 'server-only';

import Product, { type ProductDocument } from '@/models/Product';
import type { ParsedProductForm } from '@/lib/product-form-parser';
import { saveProductImages } from '@/lib/product-images';
import type { AdminListQuery, AdminPage } from '@/data/admin-page';
import type { AdminProduct } from '@/data/admin-product';
import { literalSearch, normalizeAdminListQuery, pageBounds } from '@/lib/admin-list-query';

export async function generateSku(categoryCode: string, excludeProductId?: string) {
  const prefix = categoryCode.toUpperCase();
  const categoryPattern = new RegExp(`^${prefix}-?\\d+$`);
  const otherProducts = excludeProductId ? { _id: { $ne: excludeProductId } } : {};

  if (excludeProductId) {
    const current = await Product.findById(excludeProductId, { sku: 1 }).lean();
    if (current && categoryPattern.test(current.sku) && !(await Product.exists({ ...otherProducts, sku: current.sku }))) {
      return current.sku;
    }
  }

  const products = await Product.find({ ...otherProducts, sku: categoryPattern }, { sku: 1, _id: 0 }).lean();
  const highest = products.reduce((max, product) => {
    const match = product.sku.match(/(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);

  for (let number = highest + 1; number <= 9999; number += 1) {
    const sku = `${prefix}-${String(number).padStart(4, '0')}`;
    if (!(await Product.exists({ ...otherProducts, sku }))) return sku;
  }
  throw new Error('This category has no available four-digit product codes.');
}

export async function listAdminProducts(input: AdminListQuery = {}): Promise<AdminPage<AdminProduct>> {
  const query = normalizeAdminListQuery(input);
  const filter: Record<string, unknown> = { status: { $ne: false } };
  if (query.category) filter['category.en'] = query.category;
  for (const key of ['availability', 'featured'] as const) if (query[key] !== undefined) filter[key] = query[key];
  if (query.search) filter.$or = ['sku', 'name.en', 'name.ar', 'description.en', 'description.ar', 'category.en', 'category.ar']
    .map(key => ({ [key]: literalSearch(query.search) }));
  const sortFields: Record<string, string> = { product: `name.${query.locale ?? 'en'}`, category: `category.${query.locale ?? 'en'}`,
    availability: 'availability', featured: 'featured', createdAt: 'createdAt' };
  const field = sortFields[query.sortBy ?? 'createdAt'] ?? 'createdAt';
  const direction = query.sortDirection === 'asc' ? 1 : -1;
  const bounds = pageBounds(await Product.countDocuments(filter), query.page, query.pageSize);
  const products = await Product.find(filter).sort({ [field]: direction, _id: direction }).skip(bounds.skip).limit(query.pageSize);
  return { items: products.map(product => JSON.parse(JSON.stringify(product)) as AdminProduct),
    total: bounds.total, page: bounds.page, pageCount: bounds.pageCount };
}

export function findAdminProduct(id: string) {
  return Product.findById(id);
}

export function adminProductExists(id: string) {
  return Product.exists({ _id: id });
}

function validateSku(sku: string, categoryCode: string) {
  if (!new RegExp(`^${categoryCode}-\\d{4}$`).test(sku)) {
    throw new Error('Generate a valid product code for the selected category.');
  }
}

async function saveSubmittedProduct(submitted: ParsedProductForm, sku: string, current?: ProductDocument) {
  return saveProductImages({
    images: submitted.images,
    sku,
    existingImages: submitted.existingImages,
    previousSku: current?.sku,
    previousImages: current?.product_image_urls,
  }, async (imageUrls) => {
    if (current && submitted.values.optionDiscounts === undefined) {
      for (const key of current.optionDiscounts?.keys() ?? []) {
        if (!Object.hasOwn(submitted.values.available_options, key)) current.optionDiscounts?.delete(key);
      }
    }

    const values = { ...submitted.values, sku, product_image_urls: imageUrls };
    const product = current ? current.set(values) : new Product(values);
    await product.save();
    return { product: product.toJSON(), imageUrls: product.product_image_urls };
  });
}

export async function createAdminProduct(submitted: ParsedProductForm) {
  const categoryCode = submitted.category.code;
  let sku = submitted.sku ?? await generateSku(categoryCode);
  validateSku(sku, categoryCode);
  if (await Product.exists({ sku })) sku = await generateSku(categoryCode);
  return saveSubmittedProduct(submitted, sku);
}

export async function updateAdminProduct(current: ProductDocument, submitted: ParsedProductForm) {
  let sku = submitted.sku ?? current.sku;
  if (sku !== current.sku) {
    if (!submitted.skuChangeConfirmed) {
      throw new Error('Confirm the warning about past orders before changing the product code.');
    }
    validateSku(sku, submitted.category.code);
  }
  if (await Product.exists({ _id: { $ne: current._id }, sku })) {
    sku = await generateSku(submitted.category.code, current._id.toString());
  }
  return saveSubmittedProduct(submitted, sku, current);
}

export function setProductAvailability(id: string, availability: boolean) {
  return Product.findOneAndUpdate({ _id: id, status: { $ne: false } }, { availability }, { new: true, runValidators: true });
}

export function archiveAdminProduct(id: string) {
  return Product.findByIdAndUpdate(id, { status: false }, { new: true, runValidators: true });
}
