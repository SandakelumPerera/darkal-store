import {
  adminUploadFailure,
  adminUploadGuard,
  readAdminUploadForm,
} from '@/lib/admin-upload-guard';
import { type NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { z } from 'zod';

import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import {
  archiveAdminProduct,
  findAdminProduct,
  serializeAdminProduct,
  setProductAvailability,
  updateAdminProduct,
} from '@/lib/admin-product-data';
import { parseProductForm } from '@/lib/product-form-parser';
import { invalidateCache } from '@/lib/cache-tags';

type Context = { params: Promise<{ id: string }> };

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function PUT(request: NextRequest, { params }: Context) {
  if (!(await isAdminRequest(request))) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id))
    return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  const rejected = await adminUploadGuard(request);
  if (rejected) return rejected;
  try {
    await connectDB();
    const current = await findAdminProduct(id);
    if (!current)
      return NextResponse.json(
        { error: 'Product not found.' },
        { status: 404 },
      );
    const submitted = parseProductForm(await readAdminUploadForm(request));
    return NextResponse.json(await updateAdminProduct(current, submitted));
  } catch (error) {
    return adminUploadFailure(error, 'invalidRequest');
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  if (!(await isAdminRequest(request))) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id))
    return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    const parsed = z
      .object({ availability: z.boolean() })
      .safeParse(await request.json());
    if (!parsed.success)
      return NextResponse.json(
        { error: 'Availability must be a boolean.' },
        { status: 400 },
      );
    await connectDB();
    const product = await setProductAvailability(id, parsed.data.availability);
    if (!product)
      return NextResponse.json(
        { error: 'Product not found.' },
        { status: 404 },
      );
    return NextResponse.json({ product: serializeAdminProduct(product) });
  } catch {
    return NextResponse.json(
      { error: 'Could not update product availability.' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  if (!(await isAdminRequest(request))) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id))
    return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    await connectDB();
    const product = await archiveAdminProduct(id);
    if (!product)
      return NextResponse.json(
        { error: 'Product not found.' },
        { status: 404 },
      );
    return NextResponse.json({
      deleted: true,
      product: serializeAdminProduct(product),
    });
  } catch {
    return NextResponse.json(
      { error: 'Could not delete product.' },
      { status: 500 },
    );
  }
}
