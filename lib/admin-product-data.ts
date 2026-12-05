import 'server-only';

import ProductSequence from '@/models/ProductSequence';
import { getAdminCategory, getCategories, resolveProductCategory } from '@/lib/category-data';
import { optionMap } from '@/lib/option-map';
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
  const categories = await getCategories();
  if (query.category) {
    const category = categories.find(category => category.slug === query.category || category.name.en === query.category);
    filter.$or = category ? [{ categoryId: category._id }, { categoryId: { $exists: false }, 'category.en': category.name.en }] : [{ 'category.en': query.category }];
  }
  for (const key of ['availability', 'featured'] as const) if (query[key] !== undefined) filter[key] = query[key];
  if (query.search) {
    const pattern = literalSearch(query.search);
    filter.$and = [{ $or: [
      ...['sku', 'name.en', 'name.ar', 'description.en', 'description.ar', 'category.en', 'category.ar'].map(key => ({ [key]: pattern })),
      { categoryId: { $in: categories.filter(category => pattern.test(category.name.en) || pattern.test(category.name.ar)).map(category => category._id) } },
    ] }];
  }
  const sortFields: Record<string, string> = { product: `name.${query.locale ?? 'en'}`, category: `category.${query.locale ?? 'en'}`,
    availability: 'availability', featured: 'featured', createdAt: 'createdAt' };
  const field = sortFields[query.sortBy ?? 'createdAt'] ?? 'createdAt';
  const direction = query.sortDirection === 'asc' ? 1 : -1;
  const bounds = pageBounds(await Product.countDocuments(filter), query.page, query.pageSize);
  const products = await Product.find(filter).sort({ [field]: direction, _id: direction }).skip(bounds.skip).limit(query.pageSize);
  return { items: products.map(product => resolveProductCategory(JSON.parse(JSON.stringify(product)) as AdminProduct, categories)),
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
  const category = await getAdminCategory(submitted.categorySlug);
  if (!category || (!category.enabled && String(current?.categoryId) !== category._id)) throw new Error('Select an enabled category.');
  return saveProductImages({
    images: submitted.images,
    sku,
    existingImages: submitted.existingImages,
    previousSku: current?.sku,
    previousImages: current?.product_image_urls,
  }, async (imageUrls) => {
    if (current && submitted.values.optionDiscounts === undefined) {
      current.set('optionDiscounts', Object.fromEntries([...(optionMap(current.optionDiscounts) ?? [])]
        .filter(([key]) => Object.hasOwn(submitted.values.available_options, key))));
    }

    // The localized snapshot remains for legacy checkout/cart presentation readers.
    // categoryId owns the relationship; reads resolve current names from Category.
    const values = { ...submitted.values, categoryId: category._id, category: category.name, sku, product_image_urls: imageUrls };
    const product = current ? current.set(values) : new Product(values);
    await product.save();
    return { product: { ...product.toJSON(), categorySlug: category.slug }, imageUrls: product.product_image_urls };
  });
}

async function allocateSku(code: string) {
  // Seed from every historical code (including archived products and old no-dash
  // codes), then use MongoDB's atomic counter across processes.
  const preview = await generateSku(code);
  const highest = Number(preview.slice(-4)) - 1;
  try { await ProductSequence.updateOne({ _id: code }, { $max: { value: highest } }, { upsert: true }); }
  catch (error) { if ((error as { code?: number }).code !== 11000) throw error; }
  const counter = await ProductSequence.findOneAndUpdate({ _id: code, value: { $lt: 9999 } }, { $inc: { value: 1 } }, { new: true });
  if (!counter) throw new Error('This category has no available four-digit product codes.');
  return `${code}-${String(counter.value).padStart(4, '0')}`;
}

export async function createAdminProduct(submitted: ParsedProductForm) {
  const category = await getAdminCategory(submitted.categorySlug);
  if (!category?.enabled) throw new Error('Select an enabled category.');
  // Establish the existing SKU unique index before accepting concurrent writes.
  await Product.init();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const sku = await allocateSku(category.code);
    try { return await saveSubmittedProduct(submitted, sku); }
    catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  throw new Error('Could not allocate a unique product code. Please retry.');
}

export async function updateAdminProduct(current: ProductDocument, submitted: ParsedProductForm) {
  const category = await getAdminCategory(submitted.categorySlug);
  if (!category) throw new Error('Select a valid category.');
  const sku = submitted.sku ?? current.sku;
  if (sku !== current.sku) {
    if (!submitted.skuChangeConfirmed) {
      throw new Error('Confirm the warning about past orders before changing the product code.');
    }
    validateSku(sku, category.code);
  }
  if (await Product.exists({ _id: { $ne: current._id }, sku })) {
    throw new Error('Product code already exists.');
  }
  return saveSubmittedProduct(submitted, sku, current);
}

export function setProductAvailability(id: string, availability: boolean) {
  return Product.findOneAndUpdate({ _id: id, status: { $ne: false } }, { availability }, { new: true, runValidators: true });
}

export function archiveAdminProduct(id: string) {
  return Product.findByIdAndUpdate(id, { status: false }, { new: true, runValidators: true });
}
