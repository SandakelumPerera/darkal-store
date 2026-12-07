import 'server-only';
import { productInputSchema } from '@/lib/product-input-validation';
import { scheduleError } from '@/utils/schedule';


import { isStoredProductImagePath, maxProductImages, maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { validPercentage, type IOptionDiscount } from '@/utils/option-pricing';
import { validOptionKey } from '@/lib/option-map';

type SubmittedText = { en?: unknown; ar?: unknown };

type SubmittedProduct = {
  sku?: unknown;
  skuChangeConfirmed?: unknown;
  name?: SubmittedText;
  description?: SubmittedText;
  categorySlug?: unknown;
  featured?: unknown;
  availability?: unknown;
  status?: unknown;
  available_options?: unknown;
  optionDiscounts?: unknown;
  additional_notes?: SubmittedText;
  existingImages?: unknown;
};

function parseDiscountExpiry(value: unknown) {
  if (value === null || value === undefined) return null;
  // Accept only UTC timestamps that round-trip without normalizing a calendar date.
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)) {
    throw new Error('Invalid discount expiry.');
  }
  const date = new Date(value);
  const canonical = value.includes('.') ? value : value.replace('Z', '.000Z');
  if (!Number.isFinite(date.getTime()) || date.toISOString() !== canonical) throw new Error('Invalid discount expiry.');
  return date;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseDiscounts(raw: unknown, options: Record<string, number>) {
  if (!isRecord(raw)) throw new Error('Invalid option discounts.');
  const discounts = new Map<string, IOptionDiscount>();
  const now = new Date();
  for (const [key, entry] of Object.entries(raw)) {
    if (!Object.hasOwn(options, key)) throw new Error('Discount references an unknown option.');
    if (!isRecord(entry) || !validPercentage(entry.percentage) || typeof entry.isActive !== 'boolean') {
      throw new Error('Each discount requires an enable flag and a whole percentage from 1 to 99.');
    }
    const expiresAt = parseDiscountExpiry(entry.expiresAt);
    const startsAt = parseDiscountExpiry(entry.startsAt);
    const issue = scheduleError(startsAt, expiresAt, now.getTime());
    if (issue) throw new Error(`Invalid discount schedule: ${issue}.`);
    discounts.set(key, { percentage: entry.percentage, isActive: entry.isActive, expiresAt,
      ...(entry.startsAt !== undefined ? { startsAt: startsAt ?? now } : {}) });
  }
  return discounts;
}

export function parseProductForm(formData: FormData) {
  const raw = formData.get('product');
  if (typeof raw !== 'string') throw new Error('Product details are missing.');

  const parsed = productInputSchema.safeParse(JSON.parse(raw));
  if (!parsed.success) throw new Error('Invalid product details.');
  const body: SubmittedProduct = parsed.data;
  const categorySlug = typeof body.categorySlug === 'string' ? body.categorySlug.trim() : '';
  if (!categorySlug) throw new Error('Select a valid category.');

  const options = body.available_options;
  if (!isRecord(options)) {
    throw new Error('Add at least one quantity and price.');
  }

  const normalizedOptions = Object.fromEntries(
    Object.entries(options).map(([quantity, price]) => {
      if (!validOptionKey(quantity) || !Number.isSafeInteger(price) || Number(price) < 0) throw new Error('Invalid option or price.');
      return [quantity, Number(price)];
    }),
  );
  if (!Object.keys(normalizedOptions).length) throw new Error('Add at least one quantity and price.');

  const images = formData.getAll('images').filter((item): item is File => item instanceof File && item.size > 0);
  const existingImages = Array.isArray(body.existingImages)
    ? body.existingImages.filter((item): item is string =>
        typeof item === 'string' &&
        (isStoredProductImagePath(item) || /^https?:\/\//.test(item)),
      )
    : [];

  if (images.length + existingImages.length === 0) throw new Error('Add at least one product image.');
  if (images.length + existingImages.length > maxProductImages) throw new Error('You can add up to three images.');
  for (const image of images) {
    if (!productImageTypes.includes(image.type)) throw new Error('Images must be JPEG, PNG, or WebP.');
    if (image.size > maxProductImageBytes) throw new Error('Each image must be 5 MB or smaller.');
  }

  const description = body.description ?? {};
  const name = body.name ?? {};
  const nameEn = typeof name.en === 'string' ? name.en.trim() : '';
  const nameAr = typeof name.ar === 'string' ? name.ar.trim() : '';
  if (!nameEn || !nameAr) throw new Error('Enter the product name in English and Arabic.');
  return {
    sku: typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : undefined,
    skuChangeConfirmed: body.skuChangeConfirmed === true,
    categorySlug,
    images,
    existingImages,
    values: {
      name: { en: nameEn, ar: nameAr },
      description: {
        en: typeof description.en === 'string' ? description.en : '',
        ar: typeof description.ar === 'string' ? description.ar : '',
      },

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

export type ParsedProductForm = ReturnType<typeof parseProductForm>;
