import 'server-only';
import { randomBytes } from 'node:crypto';
import Order, { type OrderDocument } from '@/models/Order';
import type { OrderSnapshot } from '@/lib/order-snapshot-validation';
import { orderSnapshotSchema } from '@/lib/order-snapshot-validation';
import { OrderApiError } from '@/lib/order-errors';
import type { OrderEmailLocale } from '@/lib/email/order-locale';

export type OrderIdentity = { guestSessionHash: string; idempotencyKeyHash: string; requestHash: string };

export function serializeGuestOrder(entry: OrderDocument) {
  return {
    reference: entry.reference, snapshot: orderSnapshotSchema.parse(entry.snapshot),
    orderStatus: entry.orderStatus, paymentStatus: entry.paymentStatus, fulfillmentStatus: entry.fulfillmentStatus,
    paymentMethod: entry.paymentMethod, currency: entry.currency,
    createdAt: entry.createdAt.toISOString(), updatedAt: entry.updatedAt.toISOString(),
  };
}

function replayOrder(entry: OrderDocument, identity: OrderIdentity) {
  if (entry.requestHash !== identity.requestHash) {
    throw new OrderApiError('idempotencyConflict', 'This idempotency key was already used for a different order request.', 409);
  }
  return { order: serializeGuestOrder(entry), replayed: true, locale: entry.customerLocale === 'ar' ? 'ar' as const : 'en' as const };
}

export async function findIdempotentOrder(identity: OrderIdentity) {
  await Order.init();
  const entry = await Order.findOne({
    guestSessionHash: identity.guestSessionHash, idempotencyKeyHash: identity.idempotencyKeyHash,
  }).select('+requestHash').readConcern('majority');
  return entry ? replayOrder(entry, identity) : null;
}

export async function insertGuestOrder(identity: OrderIdentity, snapshot: OrderSnapshot, customerLocale: OrderEmailLocale = 'en') {
  await Order.init(); // Await the unique indexes before accepting public writes.
  for (let attempt = 0; attempt < 5; attempt++) {
    const now = new Date();
    const reference = `CS-${now.toISOString().slice(0, 10).replaceAll('-', '')}-${randomBytes(6).toString('hex').toUpperCase()}`;
    try {
      const entry = await new Order({
        ...identity, reference, snapshot, customerLocale,
        statusHistory: [{
          orderStatus: 'PENDING', paymentStatus: 'UNPAID', fulfillmentStatus: 'UNFULFILLED', at: now, actor: 'SYSTEM',
        }],
      }).save({ w: 'majority' });
      return { order: serializeGuestOrder(entry), replayed: false };
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 11000)) throw error;
      const replay = await findIdempotentOrder(identity);
      if (replay) return replay;
      // A reference collision must allocate another reference, never overwrite an order.
      const pattern = 'keyPattern' in error ? error.keyPattern : null;
      if (pattern && typeof pattern === 'object' && 'idempotencyKeyHash' in pattern) {
        throw new OrderApiError('orderProcessing', 'Submission is processing. Retry with the same idempotency key.', 409, { retryAfter: 1 });
      }
      if (!pattern || typeof pattern !== 'object' || !('reference' in pattern)) throw error;
    }
  }
  throw new OrderApiError('referenceUnavailable', 'Unable to allocate an order reference. Please retry.', 503);
}

export async function getGuestOrder(reference: string, guestSessionHash: string) {
  const entry = await Order.findOne({ reference, guestSessionHash }).readConcern('majority');
  if (!entry) throw new OrderApiError('orderNotFound', 'Order not found.', 404);
  return serializeGuestOrder(entry);
}

export async function getGuestSubmission(idempotencyKeyHash: string, guestSessionHash: string) {
  const entry = await Order.findOne({ idempotencyKeyHash, guestSessionHash }).readConcern('majority');
  if (!entry) throw new OrderApiError('orderNotFound', 'Order not found.', 404);
  return serializeGuestOrder(entry);
}
