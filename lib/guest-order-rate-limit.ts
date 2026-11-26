import 'server-only';
import { isIP } from 'node:net';
import type { NextRequest } from 'next/server';
import GuestRateLimit from '@/models/GuestRateLimit';
import connectDB from '@/lib/mongodb';
import { guestHash } from '@/lib/guest-checkout-security';
import { OrderApiError } from '@/lib/order-errors';

export async function consumeGuestLimit(scope: string, identity: string, maximum: number, windowMs: number, now = Date.now()) {
  await connectDB();
  await GuestRateLimit.init();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const key = guestHash('rate', `${scope}:${identity}:${windowStart}`);
  const update = { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + windowMs * 2) } };
  let entry;
  try {
    entry = await GuestRateLimit.findOneAndUpdate({ _id: key }, update, { upsert: true, returnDocument: 'after' });
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 11000)) throw error;
    entry = await GuestRateLimit.findOneAndUpdate({ _id: key }, { $inc: { count: 1 } }, { returnDocument: 'after' });
  }
  if (!entry || entry.count > maximum) {
    throw new OrderApiError('rateLimited', 'Too many requests. Please try again later.', 429, {
      retryAfter: Math.max(1, Math.ceil((windowStart + windowMs - now) / 1000)),
    });
  }
}

export function guestNetworkIdentity(request: NextRequest) {
  // Never trust arbitrary forwarding headers. Configure only a header overwritten by your trusted ingress.
  const header = process.env.ORDER_TRUSTED_IP_HEADER?.toLowerCase();
  if (!header) return 'global';
  const address = request.headers.get(header)?.trim();
  if (!address || !isIP(address)) {
    throw new OrderApiError('networkIdentityUnavailable', 'Checkout network verification is unavailable.', 503);
  }
  return address;
}

export async function limitGuestSubmission(request: NextRequest, guestId: string) {
  await consumeGuestLimit('orders-network', guestNetworkIdentity(request), 300, 60 * 60 * 1000);
  await consumeGuestLimit('orders-session', guestId, 10, 10 * 60 * 1000);
}
