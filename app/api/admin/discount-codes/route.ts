import { NextResponse, type NextRequest } from 'next/server';
import { createDiscountCode } from '@/lib/admin-discount-code-data';
import { listDiscountCodes } from '@/lib/admin-discount-code-data';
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
    const discountCode = await createDiscountCode(values);
    return NextResponse.json({ discountCode }, { status: 201 });
  });
}
