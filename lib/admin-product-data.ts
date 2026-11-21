import 'server-only';

import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

import { getAdminCategory } from '@/data/admin-categories';
import Product from '@/models/Product';

import { validPercentage, type IOptionDiscount } from '@/utils/option-pricing';

const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
const allowedImageFormats = new Set(['jpeg', 'png', 'webp']);
const maxImageSize = 5 * 1024 * 1024;

type SubmittedProduct = {
  sku?: unknown;
  skuChangeConfirmed?: unknown;
  name?: { en?: unknown; ar?: unknown };
  description?: { en?: unknown; ar?: unknown };
  categorySlug?: unknown;
  featured?: unknown;
  availability?: unknown;
  status?: unknown;
  available_options?: unknown;
  optionDiscounts?: unknown;
  additional_notes?: { en?: unknown; ar?: unknown };
  existingImages?: unknown;
};

function parseDiscounts(raw: unknown, options: Record<string, number>) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid option discounts.');
  const discounts = new Map<string, IOptionDiscount>();
  for (const [key, entry] of Object.entries(raw)) {
    if (!Object.hasOwn(options, key)) throw new Error('Discount references an unknown option.');
    if (!entry || typeof entry !== 'object' || !validPercentage(entry.percentage) || typeof entry.isActive !== 'boolean') {
      throw new Error('Each discount requires an enable flag and a whole percentage from 1 to 99.');
    }
    let expiresAt: Date | null = null;
    if (entry.expiresAt !== null && entry.expiresAt !== undefined) {
      // The admin sends UTC ISO timestamps. Reject invalid and normalized calendar dates.
      const iso = entry.expiresAt;
      if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(iso)) throw new Error('Invalid discount expiry.');
      expiresAt = new Date(iso);
      if (!Number.isFinite(expiresAt.getTime()) || expiresAt.toISOString() !== (iso.includes('.') ? iso : iso.replace('Z', '.000Z'))) {
        throw new Error('Invalid discount expiry.');
      }
    }
    discounts.set(key, { percentage: entry.percentage, isActive: entry.isActive, expiresAt });
  }
  return discounts;
}

export function parseProductForm(formData: FormData) {
  const raw = formData.get('product');
  if (typeof raw !== 'string') throw new Error('Product details are missing.');

  const body = JSON.parse(raw) as SubmittedProduct;
  const category = typeof body.categorySlug === 'string' ? getAdminCategory(body.categorySlug) : undefined;
  if (!category) throw new Error('Select a valid category.');

  const options = body.available_options;
  if (!options || typeof options !== 'object' || Array.isArray(options)) {
    throw new Error('Add at least one quantity and price.');
  }

  const normalizedOptions = Object.fromEntries(
    Object.entries(options).map(([quantity, price]) => [quantity.trim(), Number(price)]),
  );

  const images = formData.getAll('images').filter((item): item is File => item instanceof File && item.size > 0);
  const existingImages = Array.isArray(body.existingImages)
    ? body.existingImages.filter((item): item is string =>
        typeof item === 'string' &&
        (/^\/api\/product-images\/[a-zA-Z0-9._-]+$/.test(item) ||
          /^\/uploads\/products\/[A-Z0-9-]+\/[A-Z0-9-]+-image-0[1-3]\.webp$/.test(item) ||
          /^https?:\/\//.test(item)),
      )
    : [];

  if (images.length + existingImages.length > 3) throw new Error('You can add up to three images.');
  for (const image of images) {
    if (!allowedImageTypes.has(image.type)) throw new Error('Images must be JPEG, PNG, or WebP.');
    if (image.size > maxImageSize) throw new Error('Each image must be 5 MB or smaller.');
  }

  const description = body.description ?? {};
  const name = body.name ?? {};
  const nameEn = typeof name.en === 'string' ? name.en.trim() : '';
  const nameAr = typeof name.ar === 'string' ? name.ar.trim() : '';
  if (!nameEn || !nameAr) throw new Error('Enter the product name in English and Arabic.');
  return {
    sku: typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : undefined,
    skuChangeConfirmed: body.skuChangeConfirmed === true,
    category,
    images,
    existingImages,
    values: {
      name: { en: nameEn, ar: nameAr },
      description: {
        en: typeof description.en === 'string' ? description.en : '',
        ar: typeof description.ar === 'string' ? description.ar : '',
      },
      category: category.name,
      featured: body.featured === true,
      availability: body.availability !== false,
      ...(body.status === undefined ? {} : { status: body.status !== false }),
      available_options: normalizedOptions,
      ...(body.optionDiscounts === undefined ? {} : { optionDiscounts: parseDiscounts(body.optionDiscounts, normalizedOptions) }),
      additional_notes: body.additional_notes &&
        (typeof body.additional_notes.en === 'string' || typeof body.additional_notes.ar === 'string')
        ? {
            en: typeof body.additional_notes.en === 'string' ? body.additional_notes.en : '',
            ar: typeof body.additional_notes.ar === 'string' ? body.additional_notes.ar : '',
          }
        : undefined,
    },
  };
}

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

export async function saveProductImages(images: File[], sku: string, existingImages: string[] = []) {
  if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(sku) || sku.length > 100) {
    throw new Error('Invalid product code for image storage.');
  }
  if (images.length + existingImages.length > 3) throw new Error('You can add up to three images.');
  if (images.length === 0) return [];

  const converted = await Promise.all(images.map(async (image) => {
    if (!allowedImageTypes.has(image.type) || image.size > maxImageSize) {
      throw new Error('Invalid product image.');
    }
    const input = Buffer.from(await image.arrayBuffer());
    try {
      const pipeline = sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 });
      const metadata = await pipeline.metadata();
      if (!metadata.format || !allowedImageFormats.has(metadata.format) || !metadata.width || !metadata.height) {
        throw new Error('Unsupported image content.');
      }
      return await pipeline.rotate().webp({ quality: 85 }).toBuffer();
    } catch {
      throw new Error(`“${image.name}” is not a valid JPEG, PNG, or WebP image.`);
    }
  }));

  const uploadRoot = path.resolve(process.cwd(), 'public', 'uploads', 'products');
  const productDirectory = path.resolve(uploadRoot, sku);
  if (!productDirectory.startsWith(`${uploadRoot}${path.sep}`)) throw new Error('Unsafe product image path.');

  let filesOnDisk: string[] = [];
  try {
    filesOnDisk = await readdir(productDirectory);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }

  const occupied = new Set<number>();
  for (const value of [...existingImages, ...filesOnDisk]) {
    const match = value.match(/-image-0([1-3])\.webp$/);
    if (match) occupied.add(Number(match[1]));
  }
  const slots = [1, 2, 3].filter((slot) => !occupied.has(slot)).slice(0, converted.length);
  if (slots.length !== converted.length) throw new Error('No safe image slots remain for this product.');

  await mkdir(productDirectory, { recursive: true });
  const saved: string[] = [];
  for (let index = 0; index < converted.length; index += 1) {
    const filename = `${sku}-image-${String(slots[index]).padStart(2, '0')}.webp`;
    const target = path.join(productDirectory, filename);
    await writeFile(target, converted[index], { flag: 'wx' });
    saved.push(`/uploads/products/${sku}/${filename}`);
  }
  return saved;
}
