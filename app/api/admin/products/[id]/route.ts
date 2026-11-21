import { type NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { isAdminRequest } from '@/lib/admin-auth';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import { generateSku, parseProductForm, saveProductImages } from '@/lib/admin-product-data';

type Context = { params: Promise<{ id: string }> };

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function PUT(request: NextRequest, { params }: Context) {
  if (!isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    await connectDB();
    const current = await Product.findById(id);
    if (!current) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    const submitted = parseProductForm(await request.formData());
    let sku = submitted.sku ?? current.sku;
    if (sku !== current.sku) {
      if (!submitted.skuChangeConfirmed) return NextResponse.json({ error: 'Confirm the warning about past orders before changing the product code.' }, { status: 400 });
      if (!new RegExp(`^${submitted.category.code}-\\d{4}$`).test(sku)) return NextResponse.json({ error: 'Generate a valid product code for the selected category.' }, { status: 400 });
    }
    const duplicate = await Product.exists({ _id: { $ne: id }, sku });
    if (duplicate) sku = await generateSku(submitted.category.code, id);
    const uploadedImages = await saveProductImages(submitted.images, sku, submitted.existingImages);
    if (submitted.values.optionDiscounts === undefined) {
      for (const key of current.optionDiscounts?.keys() ?? []) {
        if (!Object.hasOwn(submitted.values.available_options, key)) current.optionDiscounts?.delete(key);
      }
    }
    current.set({
      ...submitted.values,
      sku,
      product_image_urls: [...submitted.existingImages, ...uploadedImages],
    });
    const product = await current.save();
    return NextResponse.json({
      product: product.toJSON(),
      imageUrls: product.product_image_urls,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update product.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

export async function PATCH(request: NextRequest, { params }: Context) {
  if (!isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    const body = await request.json() as { availability?: unknown };
    if (typeof body.availability !== 'boolean') return NextResponse.json({ error: 'Availability must be a boolean.' }, { status: 400 });
    await connectDB();
    const product = await Product.findOneAndUpdate({ _id: id, status: { $ne: false } }, { availability: body.availability }, { new: true, runValidators: true });
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ product: product.toJSON() });
  } catch {
    return NextResponse.json({ error: 'Could not update product availability.' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: Context) {
  if (!isAdminRequest(request)) return unauthorized();
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
  try {
    await connectDB();
    const product = await Product.findByIdAndUpdate(id, { status: false }, { new: true, runValidators: true });
    if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
    return NextResponse.json({ deleted: true, product: product.toJSON() });
  } catch {
    return NextResponse.json({ error: 'Could not delete product.' }, { status: 500 });
  }
}
