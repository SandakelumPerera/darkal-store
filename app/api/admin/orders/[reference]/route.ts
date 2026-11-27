import type { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import { getAdminOrder, transitionAdminOrder } from '@/lib/admin-order-data';
import { adminOrderResponse, readAdminOrderMutation, validateOrderReference } from '@/lib/admin-order-http';

type Context = { params: Promise<{ reference: string }> };
export function GET(request: NextRequest, { params }: Context) {
  return adminOrderResponse(request, async () => {
    const { reference } = await params;
    validateOrderReference(reference);
    await connectDB();
    return { order: await getAdminOrder(reference) };
  });
}
export function PATCH(request: NextRequest, { params }: Context) {
  return adminOrderResponse(request, async () => {
    const { reference } = await params;
    validateOrderReference(reference);
    const input = await readAdminOrderMutation(request);
    await connectDB();
    return { order: await transitionAdminOrder(reference, input) };
  });
}
