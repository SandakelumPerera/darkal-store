import 'server-only';
import { productInputSchema } from '@/lib/product-input-validation';
import { scheduleError } from '@/utils/schedule';


import { CatalogImageError } from '@/lib/image-processing';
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

function parseDiscounts(
  raw: unknown,
  options: Record<string, number>,
  existingDiscounts?: Map<string, IOptionDiscount> | Record<string, IOptionDiscount>,
) {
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
    const previous = existingDiscounts instanceof Map
      ? existingDiscounts.get(key)
      : existingDiscounts?.[key];
    const issue = scheduleError(startsAt, expiresAt, now.getTime(), {
      start: previous?.startsAt,
      end: previous?.expiresAt,
    });
    if (issue) throw new Error(`Invalid discount schedule: ${issue}.`);
    discounts.set(key, { percentage: entry.percentage, isActive: entry.isActive, expiresAt,
      ...(entry.startsAt !== undefined ? { startsAt: startsAt ?? now } : {}) });
  }
  return discounts;
}

export function parseProductForm(
  formData: FormData,
  existingDiscounts?: Map<string, IOptionDiscount> | Record<string, IOptionDiscount>,
) {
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

  const images = [...formData.getAll('image'), ...formData.getAll('images')];
  if (images.length > 1) throw new CatalogImageError('imageLimit');
  if (!images.every((item) => item instanceof File && item.size > 0)) throw new CatalogImageError('imageInvalid');

  const description = body.description ?? {};
  const name = body.name ?? {};
  const nameEn = typeof name.en === 'string' ? name.en.trim() : '';
  const nameAr = typeof name.ar === 'string' ? name.ar.trim() : '';
  if (!nameEn || !nameAr) throw new Error('Enter the product name in English and Arabic.');
  return {
    sku: typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : undefined,
    skuChangeConfirmed: body.skuChangeConfirmed === true,
    categorySlug,
    image: images[0] as File | undefined,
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
      ...(body.optionDiscounts === undefined ? {} : { optionDiscounts: parseDiscounts(body.optionDiscounts, normalizedOptions, existingDiscounts) }),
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
