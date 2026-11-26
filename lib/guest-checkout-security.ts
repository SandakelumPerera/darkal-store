import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { NextRequest } from 'next/server';
import { OrderApiError } from '@/lib/order-errors';

export const guestSessionLifetimeMs = 30 * 24 * 60 * 60 * 1000;
export const guestCheckoutCookie = process.env.NODE_ENV === 'production'
  ? '__Host-chat_spices_guest' : 'chat_spices_guest';
export const guestCookieOptions = {
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict' as const,
  path: '/', maxAge: guestSessionLifetimeMs / 1000,
};

export function guestHash(scope: string, value: string) {
  const secret = process.env.GUEST_CHECKOUT_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new OrderApiError('guestCheckoutUnavailable', 'Guest checkout is not configured.', 503);
  }
  return createHmac('sha256', secret).update(`chat-spices:guest:${scope}:v1:${value}`).digest('hex');
}

export function issueGuestSession(now = Date.now()) {
  const id = randomBytes(32).toString('hex');
  const expiresAt = now + guestSessionLifetimeMs;
  const payload = `${id}.${expiresAt}`;
  return { id, expiresAt, token: `${payload}.${guestHash('cookie', payload)}` };
}

export function readGuestSession(request: NextRequest, now = Date.now()) {
  const token = request.cookies.get(guestCheckoutCookie)?.value ?? '';
  if (!/^[a-f0-9]{64}\.\d{13}\.[a-f0-9]{64}$/.test(token)) {
    throw new OrderApiError('guestUnauthorized', 'A valid guest checkout session is required.', 401);
  }
  const [id, expiration, received] = token.split('.');
  const expected = guestHash('cookie', `${id}.${expiration}`);
  if (!timingSafeEqual(Buffer.from(received, 'hex'), Buffer.from(expected, 'hex'))
    || Number(expiration) <= now || Number(expiration) > now + guestSessionLifetimeMs) {
    throw new OrderApiError('guestUnauthorized', 'A valid guest checkout session is required.', 401);
  }
  return { id, expiresAt: Number(expiration) };
}
