import { NextResponse, type NextRequest } from 'next/server';
import { guestHash, readGuestSession } from '@/lib/guest-checkout-security';
import { consumeGuestLimit } from '@/lib/guest-order-rate-limit';
import { getGuestOrder } from '@/lib/order-data';
import { orderReferencePattern } from '@/data/order';
import { OrderApiError } from '@/lib/order-errors';
import { orderResponse, orderResponseHeaders } from '@/lib/order-http';
import connectDB from '@/lib/mongodb';

type Context = { params: Promise<{ reference: string }> };
export function GET(request: NextRequest, { params }: Context) {
  return orderResponse(async () => {
    const session = readGuestSession(request);
    await consumeGuestLimit('order-confirmation', session.id, 60, 60 * 1000);
    const { reference } = await params;
    if (!orderReferencePattern.test(reference)) throw new OrderApiError('orderNotFound', 'Order not found.', 404);
    await connectDB();
    return NextResponse.json({ order: await getGuestOrder(reference, guestHash('session', session.id)) }, { headers: orderResponseHeaders });
  });
}
