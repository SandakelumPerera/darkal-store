import type { NextRequest } from 'next/server';
import connectDB from '@/lib/mongodb';
import { listAdminOrders } from '@/lib/admin-order-data';
import { adminOrderResponse } from '@/lib/admin-order-http';
import { readAdminListQuery } from '@/lib/admin-list-query';

export function GET(request: NextRequest) {
  return adminOrderResponse(request, async () => {
    const query = readAdminListQuery(request.nextUrl.searchParams, 'orders');
    await connectDB();
    return listAdminOrders(query);
  });
}
