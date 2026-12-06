import { NextResponse, type NextRequest } from 'next/server';
import { deleteDeliveryCity, getDeliveryCity, updateDeliveryCity } from '@/lib/admin-delivery-data';
import { deliveryAdminResponse, readDeliveryJson, validateDeliveryId } from '@/lib/admin-delivery-http';
import connectDB from '@/lib/mongodb';
import { invalidateCache } from '@/lib/cache-tags';

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return deliveryAdminResponse(request, async () => {
    const { id } = await params;
    validateDeliveryId(id);
    await connectDB();
    return NextResponse.json({ city: await getDeliveryCity(id) });
  });
}

export function PUT(request: NextRequest, { params }: Context) {
  return deliveryAdminResponse(request, async () => {
    const { id } = await params;
    validateDeliveryId(id);
    const input = await readDeliveryJson(request);
    await connectDB();
    const city = await updateDeliveryCity(id, input);
    invalidateCache('delivery');
    return NextResponse.json({ city });
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return deliveryAdminResponse(request, async () => {
    const { id } = await params;
    validateDeliveryId(id);
    await connectDB();
    await deleteDeliveryCity(id);
    invalidateCache('delivery');
    return NextResponse.json({ deleted: true });
  });
}
