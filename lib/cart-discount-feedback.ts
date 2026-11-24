import type { QuoteFailure } from '@/lib/cart-quote-client';

const discountCodes = new Set(['codeNotFound', 'codeDisabled', 'codeExpired', 'codeInvalid', 'minimumSpend']);

export function cartDiscountError(failure: QuoteFailure | null): string | null {
  if (!failure) return null;
  const issue = failure.issues.find((entry) => entry.path?.[0] === 'discountCode');
  const code = issue?.code ?? failure.code;
  if (!issue && !discountCodes.has(code)) return null;
  return code === 'invalidRequest' ? 'codeInvalid' : code;
}
