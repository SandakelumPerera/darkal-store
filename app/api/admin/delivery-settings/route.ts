import { NextResponse, type NextRequest } from 'next/server';
import { saveDeliverySettings } from '@/lib/admin-delivery-data';
import { getDeliverySettings } from '@/lib/delivery-data';
import { deliveryAdminResponse, readDeliveryJson } from '@/lib/admin-delivery-http';
import connectDB from '@/lib/mongodb';
import { invalidateCache } from '@/lib/cache-tags';

export function GET(request: NextRequest) {
  return deliveryAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({ settings: await getDeliverySettings() });
  });
}

export function PUT(request: NextRequest) {
  return deliveryAdminResponse(request, async () => {
    const input = await readDeliveryJson(request);
    await connectDB();
    const settings = await saveDeliverySettings(input);
    invalidateCache('delivery');
    return NextResponse.json({ settings });
  });
}
