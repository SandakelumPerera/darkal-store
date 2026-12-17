import { z } from 'zod';
import { scheduleError } from '@/utils/schedule';
import type { AdminBundleOffer, BundleOfferValues, BundlePricingProduct } from '@/data/bundle-offer';
import { bundleOfferSchema, offerImageSchema } from '@/lib/bundle-offer-validation';
import { calculateBundlePrice, validBundleQuantity } from '@/utils/bundle-pricing';
import { parseJodFils, formatJodInput } from '@/utils/money';
import { parseLocalDateInput, toLocalDateInput } from '@/utils/local-date-input';

const fields = z.object({
  title: bundleOfferSchema.shape.title,
  description: bundleOfferSchema.shape.description,
  items: z.array(z.object({
    productId: z.string(),
    optionKey: z.string(),
    quantity: z.number({ error: 'quantityInvalid' }).refine(validBundleQuantity, 'quantityInvalid'),
  })),
  discount: z.string(),
  expiresAt: z.string(),
  startsAt: z.string().optional(),
  isActive: z.boolean(),
  image: offerImageSchema.optional(),
});

export type OfferFormValues = z.input<typeof fields>;
export type SubmittedOffer = { values: BundleOfferValues; image?: File };

export function makeOfferFormSchema(products: ReadonlyMap<string, BundlePricingProduct>, offer?: AdminBundleOffer) {
  return fields.transform((fields, ctx): SubmittedOffer => {
    const discountFils = parseJodFils(fields.discount);
    const previousExpiry = offer?.expiresAt ? new Date(offer.expiresAt) : undefined;
    const previousStart = offer?.startsAt ? new Date(offer.startsAt) : undefined;
    const expiry = fields.expiresAt ? parseLocalDateInput(fields.expiresAt, previousExpiry) : null;
    const startsAt = fields.startsAt ? parseLocalDateInput(fields.startsAt, previousStart) : null;
    const scheduleIssue = startsAt === undefined
      ? 'startInvalid'
      : scheduleError(startsAt, expiry, Date.now(), { start: previousStart ?? null, end: previousExpiry ?? null });
    if (scheduleIssue) ctx.addIssue({ code: 'custom', path: [scheduleIssue === 'startPast' || scheduleIssue === 'startInvalid' ? 'startsAt' : 'expiresAt'], message: scheduleIssue });
    if (!offer && !fields.image) ctx.addIssue({ code: 'custom', path: ['image'], message: 'imageRequired' });
    if (discountFils === undefined) ctx.addIssue({ code: 'custom', path: ['discount'], message: 'discountInvalid' });
    if (expiry === undefined) ctx.addIssue({ code: 'custom', path: ['expiresAt'], message: 'expiryInvalid' });
    if (ctx.issues.length || discountFils === undefined || expiry === undefined) return z.NEVER;

    const checked = bundleOfferSchema.safeParse({
      title: fields.title, description: fields.description, items: fields.items,
      discountFils, expiresAt: expiry?.toISOString() ?? null, isActive: fields.isActive,
      ...(fields.startsAt !== undefined ? { startsAt: startsAt?.toISOString() ?? null } : {}),
    });
    if (!checked.success) {
      for (const issue of checked.error.issues) ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
      return z.NEVER;
    }

    const price = calculateBundlePrice(checked.data.items, discountFils, products);
    if (price.issue) {
      ctx.addIssue({ code: 'custom', path: [price.issue === 'discountTooLarge' ? 'discount' : 'items'], message: price.issue });
      return z.NEVER;
    }
    return { values: checked.data, image: fields.image };
  });
}

export function offerDefaults(offer?: AdminBundleOffer): OfferFormValues {
  return {
    title: offer?.title ?? { en: '', ar: '' },
    description: offer?.description ?? { en: '', ar: '' },
    items: offer?.items ?? [{ productId: '', optionKey: '', quantity: 1 }],
    discount: offer ? formatJodInput(offer.discountFils) : '0',
    expiresAt: offer?.expiresAt ? toLocalDateInput(new Date(offer.expiresAt)) : '',
    startsAt: offer?.startsAt && Date.parse(offer.startsAt) > Date.now() ? toLocalDateInput(new Date(offer.startsAt)) : '',
    isActive: offer?.isActive ?? true,
  };
}
