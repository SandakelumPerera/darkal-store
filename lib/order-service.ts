import 'server-only';
import { quoteCart } from '@/lib/cart-pricing';
import { CartQuotationError } from '@/lib/cart-validation';
import { parseGuestOrder, type GuestOrderRequest } from '@/lib/order-validation';
import { guestHash } from '@/lib/guest-checkout-security';
import { consumeGuestLimit } from '@/lib/guest-order-rate-limit';
import { findIdempotentOrder, insertGuestOrder } from '@/lib/order-data';
import { orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { OrderApiError } from '@/lib/order-errors';
import connectDB from '@/lib/mongodb';
import { readQuoteAcknowledgment } from '@/lib/cart-quote-acknowledgment';

function quotationInput(input: GuestOrderRequest) {
  return {
    items: input.items, discountCode: input.discountCode, fulfillment: input.fulfillment,
    acknowledgment: input.acknowledgment,
  };
}

function intentFingerprint(input: GuestOrderRequest) {
  // Bind normalized commercial intent, not the renewable acknowledgment.
  const { items, discountCode, fulfillment, customer, deliveryAddress, notes } = input;
  return guestHash('intent', JSON.stringify({ items, discountCode, fulfillment, customer, deliveryAddress, notes }));
}

export async function createGuestOrder(raw: unknown, guestId: string, idempotencyKey: string) {
  const input = parseGuestOrder(raw);
  const identity = {
    guestSessionHash: guestHash('session', guestId),
    idempotencyKeyHash: guestHash('idempotency', idempotencyKey),
    requestHash: intentFingerprint(input),
  };
  await connectDB();
  const replay = await findIdempotentOrder(identity);
  if (replay) return replay; // Completed orders replay even after quote expiry or catalog changes.
  try {
    const quotation = await quoteCart(quotationInput(input));
    if (!('fulfillment' in quotation)) throw new Error('Fulfillment quotation required.');
    await consumeGuestLimit('orders-mobile', input.customer.mobile, 3, 60 * 60 * 1000);
    await consumeGuestLimit('orders-email', input.customer.email, 5, 60 * 60 * 1000);
    const pricing = Object.fromEntries(Object.entries(quotation).filter(([key]) => key !== 'acknowledgment'));
    const snapshot = orderSnapshotSchema.parse({
      customer: input.customer, notes: input.notes, deliveryAddress: input.deliveryAddress, quotation: pricing,
    });
    readQuoteAcknowledgment(input.acknowledgment); // Do not persist a token that expired during admission checks.
    return await insertGuestOrder(identity, snapshot);
  } catch (error) {
    if (!(error instanceof CartQuotationError)
      || !['quoteChanged', 'quoteAcknowledgmentExpired'].includes(error.issues[0]?.code)) throw error;
    const refreshed = await quoteCart({ ...quotationInput(input), acknowledgment: undefined });
    if (!('fulfillment' in refreshed)) throw new Error('Fulfillment quotation required.');
    throw new OrderApiError('quoteChanged', 'Review and confirm the updated quotation.', 409, {
      path: ['acknowledgment'], quotation: refreshed,
    });
  }
}
