import { NextResponse, type NextRequest } from 'next/server';
import { createDeliveryCity, listDeliveryCities } from '@/lib/admin-delivery-data';
import { deliveryAdminResponse, readDeliveryJson } from '@/lib/admin-delivery-http';
import connectDB from '@/lib/mongodb';
import { invalidateCache } from '@/lib/cache-tags';

export function GET(request: NextRequest) {
  return deliveryAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({ cities: await listDeliveryCities() });
  });
}

export function POST(request: NextRequest) {
  return deliveryAdminResponse(request, async () => {
    const input = await readDeliveryJson(request);
    await connectDB();
    const city = await createDeliveryCity(input);
    invalidateCache('delivery');
    return NextResponse.json({ city }, { status: 201 });
  });
}
