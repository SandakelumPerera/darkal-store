import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type {
  FulfilledCartPricing,
  QuoteAcknowledgment,
} from '@/data/cart-fulfillment';
import { CartQuotationError } from '@/lib/cart-validation';
import { cartQuoteFingerprint } from '@/lib/cart-quote-fingerprint';

export const quoteAcknowledgmentLifetimeMs = 5 * 60 * 1000;
const domain = 'chat-spices:cart-quote:v1:';
const claimsSchema = z.strictObject({
  version: z.literal(1),
  issuedAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  expiresAt: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
});
export type VerifiedQuoteAcknowledgment = z.output<typeof claimsSchema>;

function signingKey() {
  const secret = process.env.QUOTATION_SIGNING_SECRET;
  if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
    throw new CartQuotationError(
      'quoteSigningUnavailable',
      'Quotation signing is not configured.',
      [],
      503,
    );
  }
  return secret;
}

function signature(payload: string) {
  return createHmac('sha256', signingKey())
    .update(domain + payload)
    .digest();
}

function reject(code: string, message: string): never {
  throw new CartQuotationError(code, message, ['acknowledgment'], 409);
}

export function issueQuoteAcknowledgment(
  quote: FulfilledCartPricing,
  now = Date.now(),
): QuoteAcknowledgment {
  const claims: VerifiedQuoteAcknowledgment = {
    version: 1,
    issuedAt: now,
    expiresAt: now + quoteAcknowledgmentLifetimeMs,
    fingerprint: cartQuoteFingerprint(quote),
  };
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  return {
    token: `${payload}.${signature(payload).toString('base64url')}`,
    issuedAt: claims.issuedAt,
    expiresAt: claims.expiresAt,
  };
}

// Authenticate and check expiration before reading the database; never decode unverified claims as prices.
export function readQuoteAcknowledgment(
  token: string,
  now = Date.now(),
): VerifiedQuoteAcknowledgment {
  if (
    typeof token !== 'string' ||
    token.length > 1024 ||
    !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{43}$/.test(token)
  ) {
    reject('quoteAcknowledgmentInvalid', 'Invalid quotation acknowledgment.');
  }
  const [payload, encodedSignature] = token.split('.');
  const received = Buffer.from(encodedSignature, 'base64url');
  const expected = signature(payload);
  if (
    received.length !== expected.length ||
    received.toString('base64url') !== encodedSignature ||
    !timingSafeEqual(received, expected)
  ) {
    reject('quoteAcknowledgmentInvalid', 'Invalid quotation acknowledgment.');
  }
  let decoded: unknown;
  try {
    const bytes = Buffer.from(payload, 'base64url');
    if (bytes.toString('base64url') !== payload)
      throw new Error('Non-canonical payload');
    decoded = JSON.parse(bytes.toString('utf8'));
  } catch {
    reject('quoteAcknowledgmentInvalid', 'Invalid quotation acknowledgment.');
  }
  const parsed = claimsSchema.safeParse(decoded);
  if (
    !parsed.success ||
    parsed.data.expiresAt - parsed.data.issuedAt !==
      quoteAcknowledgmentLifetimeMs ||
    parsed.data.issuedAt > now
  ) {
    reject('quoteAcknowledgmentInvalid', 'Invalid quotation acknowledgment.');
  }
  if (parsed.data.expiresAt <= now)
    reject(
      'quoteAcknowledgmentExpired',
      'Quotation acknowledgment has expired.',
    );
  return parsed.data;
}

// Only call with a newly calculated server quotation, never a browser-submitted quotation object.
export function assertQuoteAcknowledged(
  claims: VerifiedQuoteAcknowledgment,
  current: FulfilledCartPricing,
  now = Date.now(),
) {
  if (claims.expiresAt <= now)
    reject(
      'quoteAcknowledgmentExpired',
      'Quotation acknowledgment has expired.',
    );
  if (claims.fingerprint !== cartQuoteFingerprint(current)) {
    reject(
      'quoteChanged',
      'Quotation changed. Review the current quotation before continuing.',
    );
  }
}
