import { NextResponse, type NextRequest } from 'next/server';
import { createDiscountCode } from '@/lib/admin-discount-code-data';
import { cachedAdminDiscountCodes } from '@/lib/cached-admin-lists';
import { adminCacheScope, invalidateCache } from '@/lib/cache-tags';
import { discountAdminResponse, readDiscountCodeJson } from '@/lib/admin-discount-code-http';
import connectDB from '@/lib/mongodb';

export function GET(request: NextRequest) {
  return discountAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({ discountCodes: await cachedAdminDiscountCodes(adminCacheScope(request)) });
  });
}

export function POST(request: NextRequest) {
  return discountAdminResponse(request, async () => {
    const values = await readDiscountCodeJson(request);
    await connectDB();
    const discountCode = await createDiscountCode(values);
    invalidateCache('discount');
    return NextResponse.json({ discountCode }, { status: 201 });
  });
}
