import { NextResponse, type NextRequest } from 'next/server';
import { createBundleOffer, listBundleOffers } from '@/lib/admin-bundle-offer-data';
import { offerAdminResponse, readOfferForm } from '@/lib/admin-bundle-offer-http';
import { BundleOfferError } from '@/lib/bundle-offer-validation';
import connectDB from '@/lib/mongodb';

export function GET(request: NextRequest) {
  return offerAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({ offers: await listBundleOffers() });
  });
}

export function POST(request: NextRequest) {
  return offerAdminResponse(request, async () => {
    const { values, image } = await readOfferForm(request);
    if (!image) throw new BundleOfferError('imageRequired');
    await connectDB();
    return NextResponse.json({ offer: await createBundleOffer(values, image) }, { status: 201 });
  });
}
