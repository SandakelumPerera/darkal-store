import { NextResponse, type NextRequest } from 'next/server';
import { offerCodePattern } from '@/data/bundle-offer';
import { isAdminRequest } from '@/lib/admin-user-auth';
import { getBundleOfferImage } from '@/lib/admin-bundle-offer-data';
import connectDB from '@/lib/mongodb';
import { getOfferByCode } from '@/data/offers';

type Context = { params: Promise<{ filename: string }> };

export async function GET(request: NextRequest, { params }: Context) {
  const headers = { 'Cache-Control': 'private, no-store' };
  const { filename } = await params;
  const code = filename.endsWith('-img.jpg') ? filename.slice(0, -8) : '';
  if (!offerCodePattern.test(code)) return new NextResponse(null, { status: 404, headers });

  try {
    await connectDB();
    if (!await isAdminRequest(request) && !await getOfferByCode(code)) {
      return new NextResponse(null, { status: 404, headers });
    }
    const image = await getBundleOfferImage(code);
    if (!image) return new NextResponse(null, { status: 404, headers });
    return new NextResponse(new Uint8Array(image), { headers: { ...headers, 'Content-Type': 'image/jpeg' } });
  } catch {
    return new NextResponse(null, { status: 500, headers });
  }
}
