import { z } from 'zod';
import { cartQuotationSchema } from '@/lib/cart-validation';
import { lineHistorySchema, type CartPurchase } from '@/lib/cart-purchase';
import { orderReferencePattern } from '@/data/order';
import { CheckoutRequestError } from '@/lib/checkout-api';

export const checkoutReceiptKey = 'chat-spices-checkout-v1';
const receiptSchema = z.strictObject({
  key: z.uuid(),
  purchase: z.strictObject({
    items: cartQuotationSchema.shape.items, lineHistory: lineHistorySchema,
    discountCode: cartQuotationSchema.shape.discountCode,
  }),
  reference: z.string().regex(orderReferencePattern).optional(),
});
export type CheckoutReceipt = z.output<typeof receiptSchema>;
export type ReceiptStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export function readCheckoutReceipt(storage: ReceiptStorage): CheckoutReceipt | null {
  try {
    const raw = storage.getItem(checkoutReceiptKey);
    return raw ? receiptSchema.parse(JSON.parse(raw)) : null;
  } catch { throw new CheckoutRequestError(409, { code: 'storageUnavailable' }); }
}
export function writeCheckoutReceipt(storage: ReceiptStorage, receipt: CheckoutReceipt) {
  try { storage.setItem(checkoutReceiptKey, JSON.stringify(receipt)); }
  catch { throw new CheckoutRequestError(409, { code: 'storageUnavailable' }); }
}
export function newCheckoutReceipt(purchase: CartPurchase, key = crypto.randomUUID()): CheckoutReceipt {
  return { key, purchase };
}
export function forgetConfirmedReceipt(reference: string) {
  try {
    if (readCheckoutReceipt(sessionStorage)?.reference === reference) sessionStorage.removeItem(checkoutReceiptKey);
  } catch { /* Never make private confirmation inaccessible because tab storage is unavailable. */ }
}
