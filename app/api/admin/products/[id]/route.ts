import { type NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import { archiveAdminProduct, findAdminProduct, setProductAvailability, updateAdminProduct } from '@/lib/admin-product-data';
import { parseProductForm } from '@/lib/product-form-parser';
import { invalidateCache } from '@/lib/cache-tags';

type Context = { params: Promise<{ id: string }> };

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function PUT(request: NextRequest, { params }: Context) {
  if (!await isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    await connectDB();
    const current = await findAdminProduct(id);
    if (!current) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const submitted = parseProductForm(await request.formData());
    const product = await updateAdminProduct(current, submitted);
    invalidateCache('product');
    return NextResponse.json(product);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update product.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  if (!await isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    const body = await request.json() as { availability?: unknown };
    if (typeof body.availability !== 'boolean') return NextResponse.json({ error: 'Availability must be a boolean.' }, { status: 400 });
    await connectDB();
    const product = await setProductAvailability(id, body.availability);
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    invalidateCache('product');
    return NextResponse.json({ product: product.toJSON() });
  } catch {
    return NextResponse.json({ error: 'Could not update product availability.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  if (!await isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    await connectDB();
    const product = await archiveAdminProduct(id);
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    invalidateCache('product');
    return NextResponse.json({ deleted: true, product: product.toJSON() });
  } catch {
    return NextResponse.json({ error: 'Could not delete product.' }, { status: 500 });
  }
}
