import { z } from 'zod';
import { normalizeDigits } from '@/utils/digits';
import { parsePhoneNumberFromString } from 'libphonenumber-js/mobile';
import { cartQuotationSchema, CartQuotationError } from '@/lib/cart-validation';
import { deliverySelectionSchema } from '@/lib/delivery-validation';
import { disposableEmailDomains, maxOrderNotesLength } from '@/data/order';

const printable = (maximum: number, minimum = 1) => z.string().transform(normalizeDigits).pipe(z.string().trim().min(minimum).max(maximum))
  .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), 'invalidText');

export const jordanMobileSchema = z.string().trim().max(32).transform(normalizeDigits).transform((value, ctx) => {
  const phone = parsePhoneNumberFromString(value, { defaultCountry: 'JO', extract: false });
  if (!phone || phone.country !== 'JO' || !phone.isValid() || phone.getType() !== 'MOBILE') {
    ctx.addIssue({ code: 'custom', message: 'mobileInvalid' });
    return z.NEVER;
  }
  return phone.number;
});

export const optionalCustomerEmailSchema = z.string().trim().toLowerCase().optional()
  .transform(value => value || undefined).pipe(z.email().max(254).optional())
  .refine(email => !email || ![...disposableEmailDomains].some(blocked => {
    const domain = email.split('@')[1] ?? '';
    return domain === blocked || domain.endsWith(`.${blocked}`);
  }), 'disposableEmail');

export function validCustomerEmail(value: string | undefined) {
  const parsed = optionalCustomerEmailSchema.safeParse(value);
  return parsed.success && Boolean(parsed.data);
}

export const orderCustomerSchema = z.strictObject({
  firstName: printable(80),
  lastName: printable(80),
  email: optionalCustomerEmailSchema,
  mobile: jordanMobileSchema,
});

export const orderAddressSchema = z.strictObject({
  streetAddress: printable(300, 3),
  building: printable(50),
  apartment: printable(50, 0).optional(),
  landmark: printable(500, 0).optional(),
});
const validOrderNotesText = (schema: z.ZodString) => schema
  .refine((value) => !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value), 'invalidText');

export const orderNotesSchema = validOrderNotesText(z.string().max(maxOrderNotesLength, 'notesTooLong').trim());
// Orders created under the previous limit must still be readable.
export const savedOrderNotesSchema = validOrderNotesText(z.string().trim().max(2000));

const orderDetailsFields = {
  customer: orderCustomerSchema,
  emailOrderSummary: z.boolean().optional().default(false),
  whatsappOrderUpdates: z.boolean().optional().default(false),
  fulfillment: deliverySelectionSchema,
  deliveryAddress: orderAddressSchema.optional(),
  notes: orderNotesSchema.default(''),
};
const orderDetailsBase = z.strictObject(orderDetailsFields);
function validateOrderDetails(value: z.output<typeof orderDetailsBase>, ctx: z.RefinementCtx) {
  if (value.emailOrderSummary && !value.customer.email) {
    ctx.addIssue({ code: 'custom', path: ['emailOrderSummary'], message: 'emailPreferenceRequiresEmail' });
  }
  if (value.fulfillment.method === 'DELIVERY' && !value.deliveryAddress) {
    ctx.addIssue({ code: 'custom', path: ['deliveryAddress'], message: 'addressRequired' });
  }
  if (value.fulfillment.method === 'PICKUP' && value.deliveryAddress) {
    ctx.addIssue({ code: 'custom', path: ['deliveryAddress'], message: 'addressNotAllowed' });
  }
}
export const orderDetailsSchema = orderDetailsBase.superRefine(validateOrderDetails);
export const guestOrderRequestSchema = cartQuotationSchema.safeExtend({
  ...orderDetailsFields, acknowledgment: z.string().min(1).max(1024),
}).superRefine(validateOrderDetails);

export const orderIdempotencyKeySchema = z.uuid();
export type GuestOrderRequest = z.output<typeof guestOrderRequestSchema>;

export function parseGuestOrder(input: unknown): GuestOrderRequest {
  const parsed = guestOrderRequestSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  throw new CartQuotationError('invalidRequest', 'Invalid order request.', [], 400,
    parsed.error.issues.map((issue) => ({
      code: 'invalidRequest', message: issue.message,
      path: issue.path.map((part) => typeof part === 'number' ? part : String(part)),
    })));
}
