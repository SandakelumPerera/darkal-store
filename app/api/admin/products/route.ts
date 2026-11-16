import { type NextRequest, NextResponse } from 'next/server';

import { isAdminRequest } from '@/lib/admin-auth';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import { generateSku, parseProductForm, saveProductImages } from '@/lib/admin-product-data';

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    await connectDB();
    const products = await Product.find({ status: { $ne: false } }).sort({ createdAt: -1 }).lean();
    return NextResponse.json({ products });
  } catch {
    return NextResponse.json({ error: 'Could not load products.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    await connectDB();
    const submitted = parseProductForm(await request.formData());
    const sku = await generateSku(submitted.category.code);
    const uploadedImages = await saveProductImages(submitted.images, sku, submitted.existingImages);
    const product = await new Product({
      ...submitted.values,
      sku,
      product_image_urls: [...submitted.existingImages, ...uploadedImages],
    }).save();
    return NextResponse.json({
      product: product.toJSON(),
      imageUrls: product.product_image_urls,
    }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not create product.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
