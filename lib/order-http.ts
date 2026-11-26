import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { CartQuotationError } from '@/lib/cart-validation';
import { OrderApiError } from '@/lib/order-errors';

export const orderResponseHeaders = {
  'Cache-Control': 'private, no-store', Vary: 'Cookie',
  'Referrer-Policy': 'no-referrer', 'X-Content-Type-Options': 'nosniff',
};

export function assertGuestWriteOrigin(request: NextRequest) {
  const expected = process.env.APP_ORIGIN ?? new URL(request.url).origin;
  if (request.headers.get('origin') !== expected || request.headers.get('sec-fetch-site') === 'cross-site') {
    throw new OrderApiError('originRejected', 'Same-origin checkout requests are required.', 403);
  }
}

export async function orderResponse(action: () => Promise<NextResponse>) {
  try { return await action(); }
  catch (error) {
    if (error instanceof CartQuotationError) {
      const extended = error instanceof OrderApiError ? error : undefined;
      return NextResponse.json({
        code: error.issues[0]?.code ?? 'invalidRequest', error: error.message, issues: error.issues,
        ...(extended?.quotation ? { quotation: extended.quotation, requiresConfirmation: true } : {}),
      }, {
        status: error.status, headers: {
          ...orderResponseHeaders,
          ...(extended?.retryAfter ? { 'Retry-After': String(extended.retryAfter) } : {}),
        },
      });
    }
    return NextResponse.json({
      code: 'requestFailed', error: 'Order operation failed.',
      issues: [{ code: 'requestFailed', message: 'Order operation failed.', path: [] }],
    }, { status: 500, headers: orderResponseHeaders });
  }
}
