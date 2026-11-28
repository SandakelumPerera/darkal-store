import { NextResponse, type NextRequest } from 'next/server';
import { readGuestSession } from '@/lib/guest-checkout-security';
import { limitGuestSubmission } from '@/lib/guest-order-rate-limit';
import { readCartQuotationJson } from '@/lib/cart-quotation-http';
import { createGuestOrder } from '@/lib/order-service';
import { orderIdempotencyKeySchema } from '@/lib/order-validation';
import { OrderApiError } from '@/lib/order-errors';
import { assertGuestWriteOrigin, orderResponse, orderResponseHeaders } from '@/lib/order-http';
import { orderEmailLocale } from '@/lib/email/order-locale';

export function POST(request: NextRequest) {
  return orderResponse(async () => {
    assertGuestWriteOrigin(request);
    if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
      throw new OrderApiError('contentTypeInvalid', 'An application/json request is required.', 415);
    }
    const session = readGuestSession(request);
    await limitGuestSubmission(request, session.id);
    const key = orderIdempotencyKeySchema.safeParse(request.headers.get('idempotency-key'));
    if (!key.success) throw new OrderApiError('idempotencyKeyInvalid', 'A UUID Idempotency-Key header is required.', 400);
    const result = await createGuestOrder(await readCartQuotationJson(request), session.id, key.data.toLowerCase(), orderEmailLocale(request.headers));
    return NextResponse.json(result, { status: result.replayed ? 200 : 201, headers: orderResponseHeaders });
  });
}
