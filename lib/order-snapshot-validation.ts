import { z } from 'zod';
import {
  deliverySettingsSchema,
  validDeliveryFils,
} from '@/lib/delivery-validation';
import {
  orderAddressSchema,
  orderCustomerSchema,
  orderNotesSchema,
  savedOrderNotesSchema,
} from '@/lib/order-validation';
import { maxBundleLines } from '@/data/bundle-offer';
import { maxCartLines } from '@/lib/cart-validation';

const money = z.number().refine(validDeliveryFils);
const text = z.strictObject({ en: z.string(), ar: z.string() });
const presentation = z.strictObject({
  name: text.optional(),
  image: z.string().optional(),
  category: text.optional(),
});
const option = z.strictObject({
  name: text.optional(),
  productId: z.string(),
  optionKey: z.string(),
  quantity: z.number().int().positive(),
  originalUnitPriceFils: money,
});
const lineFields = {
  quantity: z.number().int().positive(),
  presentation: presentation.optional(),
  originalLineTotalFils: money.optional(),
  originalUnitPriceFils: money,
  effectiveUnitPriceFils: money,
  lineTotalFils: money,
  discount: z
    .strictObject({
      type: z.enum(['option', 'bundle']),
      amountFils: money,
      percentage: z.number().optional(),
      expiresAt: z.number().nullable(),
    })
    .nullable(),
  options: z.array(option).min(1).max(maxBundleLines),
};
const line = z.discriminatedUnion('type', [
  z.strictObject({
    ...lineFields,
    type: z.literal('product'),
    productId: z.string(),
    optionKey: z.string(),
  }),
  z.strictObject({
    ...lineFields,
    type: z.literal('bundle'),
    offerId: z.string(),
  }),
]);
const appliedCode = z.strictObject({
  code: z.string(),
  type: z.enum(['percentage', 'fixed']),
  value: money,
  discountAmountFils: money,
});
const pendingCode = z.strictObject({
  code: z.string(),
  type: z.enum(['percentage', 'fixed']),
  value: money,
  minimumSubtotalFils: money,
  remainingSubtotalFils: money,
});
const pickupLocation = deliverySettingsSchema.shape.pickupLocation.superRefine(
  (location, ctx) => {
    if (
      (['name', 'address'] as const).some((field) =>
        Object.values(location[field]).some((text) => !text.trim()),
      )
    ) {
      ctx.addIssue({ code: 'custom', message: 'pickupSnapshotInvalid' });
    }
  },
);
const fulfillment = z.discriminatedUnion('method', [
  z.strictObject({
    method: z.literal('DELIVERY'),
    city: z.strictObject({ identifier: z.string(), name: text }),
    deliveryFeeFils: money,
    freeDeliveryEligible: z.boolean(),
  }),
  z.strictObject({
    method: z.literal('PICKUP'),
    city: z.null(),
    deliveryFeeFils: z.literal(0),
    freeDeliveryEligible: z.literal(false),
    pickupLocation,
  }),
]);
export const orderQuotationSnapshotSchema = z
  .strictObject({
    items: z.array(line).min(1).max(maxCartLines),
    merchandiseSubtotalFils: money,
    discountAmountFils: money,
    finalMerchandiseTotalFils: money,
    appliedDiscountCode: appliedCode.nullable(),
    pendingDiscountCode: pendingCode.nullable(),
    originalMerchandiseTotalFils: money.nullable(),
    merchandiseSavingsFils: money.nullable(),
    fulfillment,
    finalPayableTotalFils: money,
    currency: z.literal('JOD'),
  })
  .superRefine((value, ctx) => {
    // Integrity assertions only; authoritative pricing remains in the existing cart/delivery services.
    if (
      ![
        value.merchandiseSubtotalFils,
        value.finalMerchandiseTotalFils,
        value.finalPayableTotalFils,
        value.fulfillment.deliveryFeeFils,
        ...value.items.map((line) => line.lineTotalFils),
      ].every(validDeliveryFils)
    )
      return;
    const sum = value.items.reduce(
      (total, item) => total + BigInt(item.lineTotalFils),
      BigInt(0),
    );
    if (
      sum !== BigInt(value.merchandiseSubtotalFils) ||
      value.finalMerchandiseTotalFils !==
        value.merchandiseSubtotalFils - value.discountAmountFils ||
      BigInt(value.finalPayableTotalFils) !==
        BigInt(value.finalMerchandiseTotalFils) +
          BigInt(value.fulfillment.deliveryFeeFils) ||
      value.finalPayableTotalFils <= 0
    ) {
      ctx.addIssue({ code: 'custom', message: 'snapshotTotalsInvalid' });
    }
  });
export const orderSnapshotSchema = z
  .strictObject({
    customer: orderCustomerSchema,
    notes: savedOrderNotesSchema,
    emailOrderSummary: z.boolean().optional().default(false),
    whatsappOrderUpdates: z.boolean().optional().default(false),
    deliveryAddress: orderAddressSchema.optional(),
    quotation: orderQuotationSnapshotSchema,
  })
  .superRefine((value, ctx) => {
    if (value.emailOrderSummary && !value.customer.email) {
      ctx.addIssue({
        code: 'custom',
        path: ['emailOrderSummary'],
        message: 'emailPreferenceRequiresEmail',
      });
    }
    if (
      (value.quotation.fulfillment.method === 'DELIVERY') !==
      Boolean(value.deliveryAddress)
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['deliveryAddress'],
        message: 'snapshotAddressInvalid',
      });
    }
  });
export type OrderSnapshot = z.output<typeof orderSnapshotSchema>;
export const newOrderSnapshotSchema = orderSnapshotSchema.safeExtend({
  notes: orderNotesSchema,
});
