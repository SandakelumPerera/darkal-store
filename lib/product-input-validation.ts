import { z } from 'zod';
import { maxProductNameLength, maxProductDescriptionLength, maxProductNotesLength, maxProductOptions } from '@/data/product-limits';
import { maxProductImages } from '@/data/product-images';
import { validOptionKey } from '@/lib/option-map';

const localized = (max: number, required = false) => z.object({
  en: z.string().trim().max(max).min(required ? 1 : 0),
  ar: z.string().trim().max(max).min(required ? 1 : 0),
});
export const productInputSchema = z.object({
  sku: z.string().trim().max(100).optional(),
  skuChangeConfirmed: z.boolean().optional(),
  name: localized(maxProductNameLength, true),
  description: localized(maxProductDescriptionLength, true),
  categorySlug: z.string().trim().min(1).max(200),
  featured: z.boolean().optional(),
  availability: z.boolean().optional(),
  status: z.boolean().optional(),
  available_options: z.record(z.string().refine(validOptionKey), z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER))
    .refine(value => Object.keys(value).length >= 1 && Object.keys(value).length <= maxProductOptions),
  optionDiscounts: z.record(z.string().refine(validOptionKey), z.object({
    percentage: z.number().int().min(1).max(99), isActive: z.boolean(),
    expiresAt: z.string().nullable().optional(), startsAt: z.string().nullable().optional(),
  })).optional(),
  additional_notes: localized(maxProductNotesLength).optional(),
  existingImages: z.array(z.string().max(2048)).max(maxProductImages).optional(),
});
