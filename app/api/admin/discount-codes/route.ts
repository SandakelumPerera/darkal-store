import { NextResponse, type NextRequest } from 'next/server';
import { createDiscountCode, listDiscountCodes } from '@/lib/admin-discount-code-data';
import { discountAdminResponse, readDiscountCodeJson } from '@/lib/admin-discount-code-http';
import connectDB from '@/lib/mongodb';

export function GET(request: NextRequest) {
  return discountAdminResponse(request, async () => {
    await connectDB();
    return NextResponse.json({ discountCodes: await listDiscountCodes() });
  });
}

export function POST(request: NextRequest) {
  return discountAdminResponse(request, async () => {
    const values = await readDiscountCodeJson(request);
    await connectDB();
    return NextResponse.json({ discountCode: await createDiscountCode(values) }, { status: 201 });
  });
}
