import { z } from 'zod';
import { orderCustomerSchema, orderDetailsSchema } from '@/lib/order-validation';
import { orderQuotationSnapshotSchema, orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { fulfillmentStatuses, orderReferencePattern, orderStatuses, paymentStatuses } from '@/data/order';
import type { PublicDeliveryConfig } from '@/data/delivery';

export const checkoutFormSchema = z.strictObject({
  customer: orderCustomerSchema, method: z.enum(['DELIVERY', 'PICKUP']), cityIdentifier: z.string(),
  emailOrderSummary: z.boolean().default(false), whatsappOrderUpdates: z.boolean().default(false),
  deliveryAddress: z.strictObject({
    streetAddress: z.string(), building: z.string(), apartment: z.string(), landmark: z.string(),
  }),
  notes: z.string(),
}).transform((fields, ctx) => {
  const parsed = orderDetailsSchema.safeParse({
    customer: fields.customer, notes: fields.notes,
    emailOrderSummary: fields.emailOrderSummary, whatsappOrderUpdates: fields.whatsappOrderUpdates,
    fulfillment: fields.method === 'PICKUP' ? { method: 'PICKUP' }
      : { method: 'DELIVERY', cityIdentifier: fields.cityIdentifier },
    ...(fields.method === 'DELIVERY' ? { deliveryAddress: fields.deliveryAddress } : {}),
  });
  if (parsed.success) return parsed.data;
  parsed.error.issues.forEach((issue) => ctx.addIssue({
    code: 'custom', message: issue.message,
    path: issue.path[0] === 'fulfillment' ? [issue.path[1] === 'cityIdentifier' ? 'cityIdentifier' : 'method'] : issue.path,
  }));
  return z.NEVER;
});

export type CheckoutFormValues = z.input<typeof checkoutFormSchema>;
export type CheckoutDetails = z.output<typeof checkoutFormSchema>;
export function checkoutDefaults(config: PublicDeliveryConfig): CheckoutFormValues {
  return {
    customer: { firstName: '', lastName: '', email: '', mobile: '' },
    emailOrderSummary: false, whatsappOrderUpdates: false,
    method: config.cities.length || !config.pickupEnabled ? 'DELIVERY' : 'PICKUP', cityIdentifier: '',
    deliveryAddress: { streetAddress: '', building: '', apartment: '', landmark: '' }, notes: '',
  };
}

export const fulfilledCheckoutQuoteSchema = orderQuotationSnapshotSchema.safeExtend({
  acknowledgment: z.strictObject({
    token: z.string().min(1).max(1024), issuedAt: z.number().int(), expiresAt: z.number().int(),
  }),
});
export const guestOrderSchema = z.strictObject({
  reference: z.string().regex(orderReferencePattern), snapshot: orderSnapshotSchema,
  orderStatus: z.enum(orderStatuses), fulfillmentStatus: z.enum(fulfillmentStatuses),
  paymentStatus: z.enum(paymentStatuses), paymentMethod: z.literal('COD'), currency: z.literal('JOD'),
  createdAt: z.iso.datetime(), updatedAt: z.iso.datetime(),
});
export type GuestOrder = z.output<typeof guestOrderSchema>;
