import { NextResponse, type NextRequest } from 'next/server';
import { deleteBundleOffer, getBundleOffer, updateBundleOffer } from '@/lib/admin-bundle-offer-data';
import { offerAdminResponse, readOfferForm, validateOfferId } from '@/lib/admin-bundle-offer-http';
import connectDB from '@/lib/mongodb';

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return offerAdminResponse(request, async () => {
    const { id } = await params;
    validateOfferId(id);
    await connectDB();
    return NextResponse.json({ offer: await getBundleOffer(id) });
  });
}

export function PUT(request: NextRequest, { params }: Context) {
  return offerAdminResponse(request, async () => {
    const { id } = await params;
    validateOfferId(id);
    const { values, image } = await readOfferForm(request, { validateSchedule: false });
    await connectDB();
    const offer = await updateBundleOffer(id, values, image);
    return NextResponse.json({ offer });
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return offerAdminResponse(request, async () => {
    const { id } = await params;
    validateOfferId(id);
    await connectDB();
    await deleteBundleOffer(id);
    return NextResponse.json({ deleted: true });
  });
}
