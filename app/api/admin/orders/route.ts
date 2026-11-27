import type { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import { listAdminOrders } from '@/lib/admin-order-data';
import { adminOrderResponse } from '@/lib/admin-order-http';

export function GET(request: NextRequest) {
  return adminOrderResponse(request, async () => {
    await connectDB();
    return { orders: await listAdminOrders() };
  });
}
