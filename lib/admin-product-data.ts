import 'server-only';

import Product, { type ProductDocument } from '@/models/Product';
import type { ParsedProductForm } from '@/lib/product-form-parser';
import { saveProductImages } from '@/lib/product-images';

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

export async function listAdminProducts() {
  const products = await Product.find({ status: { $ne: false } }).sort({ createdAt: -1 });
  return products.map(product => product.toJSON());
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
