import { z } from 'zod';
import { discountCodeText } from '@/lib/discount-code-validation';
import { deliverySelectionSchema } from '@/lib/delivery-validation';

export const maxCartBodyBytes = 32 * 1024;
export const maxCartLines = 50;
export const maxCartQuantity = 100;
export const maxCartUnits = 1000;

const id = z.string().regex(/^[a-f\d]{24}$/i).toLowerCase();
const quantity = z.number().int().min(1).max(maxCartQuantity);
export const cartQuotationSchema = z.strictObject({
  items: z.array(z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('product'),
      productId: id,
      optionKey: z.string().min(1).max(200),
      quantity,
    }),
    z.strictObject({ type: z.literal('bundle'), offerId: id, quantity }),
  ])).min(1).max(maxCartLines),
  discountCode: discountCodeText.optional(),
  fulfillment: deliverySelectionSchema.optional(),
  acknowledgment: z.string().min(1).max(1024).optional(),
}).superRefine(({ items, fulfillment, acknowledgment }, ctx) => {
  if (items.reduce((total, item) => total + item.quantity, 0) > maxCartUnits) {
    ctx.addIssue({ code: 'custom', path: ['items'], message: 'Cart quantity exceeds the limit.' });
  }
  if (acknowledgment !== undefined && !fulfillment) {
    ctx.addIssue({ code: 'custom', path: ['fulfillment'], message: 'Acknowledgment requires a fulfillment selection.' });
  }
});

export type CartIssue = { code: string; message: string; path: (string | number)[] };
export class CartQuotationError extends Error {
  readonly issues: CartIssue[];
  readonly status: number;

  constructor(code: string, message: string, path: (string | number)[] = [], status = 422, issues?: CartIssue[]) {
    super(message);
    this.name = 'CartQuotationError';
    this.status = status;
    this.issues = issues ?? [{ code, message, path }];
  }
}

export function parseCartQuotation(input: unknown) {
  const result = cartQuotationSchema.safeParse(input);
  if (!result.success) {
    throw new CartQuotationError('invalidRequest', 'Invalid cart quotation request.', [], 400,
      result.error.issues.map((issue) => ({
        code: 'invalidRequest', message: issue.message,
        path: issue.path.map((part) => typeof part === 'number' ? part : String(part)),
      })));
  }
  return result.data;
}
