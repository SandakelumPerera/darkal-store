import { z } from 'zod';
import { scheduleError } from '@/utils/schedule';
import { maxBundleLines } from '@/data/bundle-offer';
import { maxDescriptionLength } from '@/data/form-limits';
import { maxProductImageBytes, productImageTypes } from '@/data/product-images';
import { validBundleDiscount, validBundleQuantity } from '@/utils/bundle-pricing';

export const offerTitle = z.string().trim().min(1, 'required').max(200, 'titleTooLong');
export const offerDescription = z.string().max(maxDescriptionLength, 'descriptionTooLong').trim().min(1, 'required');
const localized = (field: typeof offerTitle) => z.strictObject({ en: field, ar: field });

export const offerProductId = z.string().regex(/^[a-f\d]{24}$/i, 'productMissing').toLowerCase();

export const bundleOfferSchema = z.strictObject({
  title: localized(offerTitle),
  description: localized(offerDescription),
  items: z.array(z.strictObject({
    productId: offerProductId,
    optionKey: z.string().min(1, 'optionInvalid'),
    quantity: z.number().refine(validBundleQuantity, 'quantityInvalid'),
  })).min(1, 'unitsRequired').max(maxBundleLines, 'tooManyItems'),
  discountFils: z.number().refine(validBundleDiscount, 'discountInvalid'),
  expiresAt: z.iso.datetime({ offset: true, error: 'expiryInvalid' }).nullable().default(null),
  isActive: z.boolean(),
  startsAt: z.iso.datetime({ offset: true, error: 'startInvalid' }).nullable().optional(),
}).refine(({ items }) => items.some((item) => item.quantity >= 2) || items.length >= 2, {
  path: ['items'], error: 'unitsRequired',
});

export function validateOfferSchedule(
  values: { startsAt?: string | null; expiresAt: string | null },
  now = Date.now(),
  previous?: { start?: Date | null; end?: Date | null },
) {
  return scheduleError(
    values.startsAt ? new Date(values.startsAt) : null,
    values.expiresAt ? new Date(values.expiresAt) : null,
    now,
    previous,
  );
}

export const offerImageSchema = z.file()
  .min(1, 'imageInvalid')
  .max(maxProductImageBytes, 'imageTooLarge')
  .refine((file) => productImageTypes.includes(file.type), 'imageInvalid');

export class BundleOfferError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}
