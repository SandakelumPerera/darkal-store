import { CartQuotationError } from '@/lib/cart-validation';
import type { FulfilledCartQuotation } from '@/data/cart-fulfillment';

export class OrderApiError extends CartQuotationError {
  readonly quotation?: FulfilledCartQuotation;
  readonly retryAfter?: number;

  constructor(code: string, message: string, status: number, options?: {
    path?: (string | number)[]; quotation?: FulfilledCartQuotation; retryAfter?: number;
  }) {
    super(code, message, options?.path ?? [], status);
    this.quotation = options?.quotation;
    this.retryAfter = options?.retryAfter;
  }
}
