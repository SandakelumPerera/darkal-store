import { fetchCartQuote } from '@/lib/cart-quote-client';
import { fulfilledCheckoutQuoteSchema, guestOrderSchema } from '@/lib/checkout-validation';
import type { GuestOrder } from '@/lib/checkout-validation';
import type { CartQuotationRequest } from '@/data/cart-quotation';
import type { FulfilledCartQuotation } from '@/data/cart-fulfillment';
import type { GuestOrderRequest } from '@/lib/order-validation';
import type { CartIssue } from '@/lib/cart-validation';

export class CheckoutRequestError extends Error {
  readonly code: string;
  readonly status: number;
  readonly issues: CartIssue[];
  readonly quotation?: FulfilledCartQuotation;
  constructor(status: number, body: { code?: string; issues?: CartIssue[]; quotation?: unknown }) {
    super(body.code ?? 'requestFailed');
    this.code = body.code ?? 'requestFailed';
    this.status = status;
    this.issues = Array.isArray(body.issues) ? body.issues : [];
    const parsed = fulfilledCheckoutQuoteSchema.safeParse(body.quotation);
    if (parsed.success) this.quotation = parsed.data;
  }
}

async function checkoutRequest(url: string, options: RequestInit, fetcher = fetch) {
  const response = await fetcher(url, { ...options, credentials: 'same-origin', cache: 'no-store' });
  const body = await response.json();
  if (!response.ok) throw new CheckoutRequestError(response.status, body);
  return body;
}

export async function fetchCheckoutQuote(request: CartQuotationRequest, signal: AbortSignal) {
  const quote = await fetchCartQuote(request, signal);
  const parsed = fulfilledCheckoutQuoteSchema.safeParse(quote);
  if (!parsed.success) throw new CheckoutRequestError(502, { code: 'requestFailed' });
  return parsed.data;
}
export async function initializeCheckoutSession() {
  await checkoutRequest('/api/checkout/session', { method: 'POST' });
}
export async function placeGuestOrder(input: GuestOrderRequest, key: string, locale: 'en' | 'ar' = 'en'): Promise<GuestOrder> {
  const body = await checkoutRequest('/api/orders', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key, 'x-locale': locale }, body: JSON.stringify(input),
  });
  return guestOrderSchema.parse(body.order);
}
export async function fetchGuestOrder(reference: string, signal?: AbortSignal) {
  const body = await checkoutRequest(`/api/orders/${encodeURIComponent(reference)}`, { signal });
  return guestOrderSchema.parse(body.order);
}
export async function recoverGuestOrder(key: string) {
  try {
    const body = await checkoutRequest(`/api/orders/submissions/${encodeURIComponent(key)}`, {});
    return guestOrderSchema.parse(body.order);
  } catch (error) {
    if (error instanceof CheckoutRequestError && error.status === 404) return null;
    throw error;
  }
}
