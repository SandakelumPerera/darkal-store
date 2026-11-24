import type { CartQuotation, CartQuotationRequest } from '@/data/cart-quotation';
import type { CartIssue } from '@/lib/cart-validation';

export type QuoteFailure = { code: string; issues: CartIssue[] };
export class CartQuoteRequestError extends Error {
  readonly failure: QuoteFailure;
  constructor(failure: QuoteFailure) { super(failure.code); this.failure = failure; }
}

export async function fetchCartQuote(
  request: CartQuotationRequest, signal: AbortSignal, fetcher: typeof fetch = fetch,
): Promise<CartQuotation> {
  const response = await fetcher('/api/cart/quote', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request), signal, cache: 'no-store',
  });
  const payload = await response.json();
  if (!response.ok) {
    throw new CartQuoteRequestError({
      code: typeof payload.code === 'string' ? payload.code : 'requestFailed',
      issues: Array.isArray(payload.issues) ? payload.issues : [],
    });
  }
  const quotation = payload.quotation as CartQuotation | undefined;
  if (!quotation || quotation.currency !== 'JOD' || !Array.isArray(quotation.items)
    || quotation.items.length !== request.items.length
    || !Number.isSafeInteger(quotation.finalMerchandiseTotalFils) || quotation.finalMerchandiseTotalFils <= 0) {
    throw new CartQuoteRequestError({ code: 'requestFailed', issues: [] });
  }
  return quotation;
}
