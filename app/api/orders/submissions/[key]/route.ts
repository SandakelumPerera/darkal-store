import { NextResponse, type NextRequest } from 'next/server';
import { guestHash, readGuestSession } from '@/lib/guest-checkout-security';
import { consumeGuestLimit } from '@/lib/guest-order-rate-limit';
import { getGuestSubmission } from '@/lib/order-data';
import { orderIdempotencyKeySchema } from '@/lib/order-validation';
import { OrderApiError } from '@/lib/order-errors';
import { orderResponse, orderResponseHeaders } from '@/lib/order-http';
import connectDB from '@/lib/mongodb';

export function GET(request: NextRequest, { params }: { params: Promise<{ key: string }> }) {
  return orderResponse(async () => {
    const session = readGuestSession(request);
    await consumeGuestLimit('order-confirmation', session.id, 60, 60 * 1000);
    const key = orderIdempotencyKeySchema.safeParse((await params).key);
    if (!key.success) throw new OrderApiError('orderNotFound', 'Order not found.', 404);
    await connectDB();
    return NextResponse.json({
      order: await getGuestSubmission(guestHash('idempotency', key.data.toLowerCase()), guestHash('session', session.id)),
    }, { headers: orderResponseHeaders });
  });
}
