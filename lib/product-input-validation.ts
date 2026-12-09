import { z } from 'zod';
import { maxProductNameLength, maxProductDescriptionLength, maxProductNotesLength, maxProductOptions } from '@/data/product-limits';
import { validOptionKey } from '@/lib/option-map';

const localized = (field: z.ZodString) => z.object({ en: field, ar: field });
export const productInputSchema = z.object({
  sku: z.string().trim().max(100).optional(),
  skuChangeConfirmed: z.boolean().optional(),
  name: localized(z.string().trim().max(maxProductNameLength).min(1)),
  description: localized(z.string().max(maxProductDescriptionLength).trim().min(1)),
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
  additional_notes: localized(z.string().max(maxProductNotesLength).trim()).optional(),
});
