import { NextResponse, type NextRequest } from 'next/server';
import { deleteDiscountCode, getDiscountCode, updateDiscountCode } from '@/lib/admin-discount-code-data';
import { discountAdminResponse, readDiscountCodeJson, validateDiscountCodeId } from '@/lib/admin-discount-code-http';
import connectDB from '@/lib/mongodb';

type Context = { params: Promise<{ id: string }> };

export function GET(request: NextRequest, { params }: Context) {
  return discountAdminResponse(request, async () => {
    const { id } = await params;
    validateDiscountCodeId(id);
    await connectDB();
    return NextResponse.json({ discountCode: await getDiscountCode(id) });
  });
}

export function PUT(request: NextRequest, { params }: Context) {
  return discountAdminResponse(request, async () => {
    const { id } = await params;
    validateDiscountCodeId(id);
    const values = await readDiscountCodeJson(request);
    await connectDB();
    const discountCode = await updateDiscountCode(id, values);
    return NextResponse.json({ discountCode });
  });
}

export function DELETE(request: NextRequest, { params }: Context) {
  return discountAdminResponse(request, async () => {
    const { id } = await params;
    validateDiscountCodeId(id);
    await connectDB();
    await deleteDiscountCode(id);
    return NextResponse.json({ deleted: true });
  });
}
