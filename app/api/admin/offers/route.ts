import { NextResponse, type NextRequest } from 'next/server';
import { createBundleOffer } from '@/lib/admin-bundle-offer-data';
import { cachedAdminOffers } from '@/lib/cached-admin-lists';
import {
  offerAdminResponse,
  readOfferForm,
} from '@/lib/admin-bundle-offer-http';
import { catalogCreateId } from '@/lib/admin-upload-guard';
import { BundleOfferError } from '@/lib/bundle-offer-validation';
import connectDB from '@/lib/mongodb';
import { adminCacheScope, invalidateCache } from '@/lib/cache-tags';

export function GET(request: NextRequest) {
  return offerAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({
      offers: await cachedAdminOffers(adminCacheScope(request)),
    });
  });
}

export function POST(request: NextRequest) {
  return offerAdminResponse(request, async () => {
    const { values, image } = await readOfferForm(request);
    if (!image) throw new BundleOfferError('imageRequired');
    await connectDB();
    return NextResponse.json(
      {
        offer: await createBundleOffer(
          values,
          image,
          await catalogCreateId(request, 'offer'),
        ),
      },
      { status: 201 },
    );
  });
}
