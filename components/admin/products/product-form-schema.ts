import { maxProductNameLength, maxProductDescriptionLength, maxProductNotesLength, maxProductOptions } from '@/data/product-limits';
import { z } from 'zod';
import { scheduleError } from '@/utils/schedule';
import { parseLocalDateInput } from '@/utils/local-date-input';
import { normalizeDigits, parseLocalizedNumber } from '@/utils/digits';
import { serializeMeasurement } from '@/utils/product-units';
import { maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { parseOptionPriceInput, validPercentage } from '@/utils/option-pricing';

const required = z.string().min(1, 'common.required');
const requiredName = required.max(maxProductNameLength, 'product.nameTooLong').refine((value) => value.trim().length > 0, 'common.required');
const requiredDescription = required.max(maxProductDescriptionLength, 'product.descriptionTooLong')
  .refine((value) => value.trim().length > 0, 'common.required');
const priceOptionSchema = z.object({
  quantity: z.string().transform(normalizeDigits),
  unit: z.string(),
  originalQuantity: z.string().optional(),
  price: z.string().transform(normalizeDigits).refine(
    (value) => {
      const price = parseOptionPriceInput(value);
      return value.trim().length > 0 && price !== undefined && price / 1000 === parseLocalizedNumber(value);
    },
    'product.invalidOption',
  ),
  enabled: z.boolean(),
  percentage: z.string().transform(normalizeDigits),
  indefinite: z.boolean(),
  expiry: z.string().transform(normalizeDigits),
  startsAt: z.string().transform(normalizeDigits).optional(),
}).superRefine((option, ctx) => {
  try { serializeMeasurement(option.quantity, option.unit, option.originalQuantity); }
  catch { ctx.addIssue({ code: 'custom', path: ['quantity'], message: 'product.invalidOption' }); }
  if (!option.enabled) return;
  if (!validPercentage(Number(option.percentage))) {
    ctx.addIssue({ code: 'custom', path: ['percentage'], message: 'discount.invalidPercentage' });
  }
  const start = option.startsAt ? parseLocalDateInput(option.startsAt) : null;
  const end = option.indefinite ? null : parseLocalDateInput(option.expiry);
  if (start === undefined) {
    ctx.addIssue({ code: 'custom', path: ['startsAt'], message: 'discount.invalidStart' });
  }
  if (end === undefined) {
    ctx.addIssue({ code: 'custom', path: ['expiry'], message: 'discount.invalidExpiry' });
  }
  const issue = scheduleError(start, end);
  if (issue) ctx.addIssue({ code: 'custom', path: [issue === 'startPast' ? 'startsAt' : 'expiry'], message: `discount.${issue}` });
});

export const productFormSchema = z.object({
  sku: z.string().min(1, 'product.codeRequired'),
  skuChangeConfirmed: z.boolean().optional(),
  nameEn: requiredName,
  nameAr: requiredName,
  descriptionEn: requiredDescription,
  descriptionAr: requiredDescription,
  categorySlug: z.string().min(1, 'product.categoryRequired'),
  options: z.array(priceOptionSchema).min(1, 'product.invalidOption').max(maxProductOptions, 'product.optionLimit'),
  image: z.file().max(maxProductImageBytes, 'product.imageTooLarge').refine(
    (file) => file.size > 0 && productImageTypes.includes(file.type),
    'product.imageInvalidType',
  ).optional(),
  savedImage: z.string().optional(),
  notesEn: z.string().max(maxProductNotesLength, 'product.notesTooLong'),
  notesAr: z.string().max(maxProductNotesLength, 'product.notesTooLong'),
  featured: z.boolean(),
  availability: z.boolean(),
}).superRefine((form, ctx) => {
  const quantities = new Set<string>();
  form.options.forEach((option, index) => {
    let key: string;
    try { key = serializeMeasurement(option.quantity, option.unit, option.originalQuantity); } catch { return; }
    if (quantities.has(key)) {
      ctx.addIssue({ code: 'custom', path: ['options', index, 'quantity'], message: 'product.duplicateOption' });
    }
    quantities.add(key);
  });
  if (!form.image && !form.savedImage) {
    ctx.addIssue({ code: 'custom', path: ['image'], message: 'product.imageRequired' });
  }
});

export type ProductFormState = z.infer<typeof productFormSchema>;
export type PriceOption = ProductFormState['options'][number];
