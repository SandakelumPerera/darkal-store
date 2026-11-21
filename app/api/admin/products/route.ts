import { type NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { isAdminRequest } from '@/lib/admin-auth';
import connectDB from '@/lib/mongodb';
import Product from '@/models/Product';
import { generateSku, parseProductForm, saveProductImages } from '@/lib/admin-product-data';
import { getAdminCategory } from '@/data/admin-categories';

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    await connectDB();
    const categorySlug = request.nextUrl.searchParams.get('categorySlug');
    if (categorySlug !== null) {
      const category = getAdminCategory(categorySlug);
      if (!category) return NextResponse.json({ error: 'Select a valid category.' }, { status: 400 });
      const productId = request.nextUrl.searchParams.get('productId') ?? undefined;
      if (productId && !mongoose.isValidObjectId(productId)) return NextResponse.json({ error: 'Invalid product id.' }, { status: 400 });
      if (productId && !(await Product.exists({ _id: productId }))) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });
      return NextResponse.json({ sku: await generateSku(category.code, productId) });
    }
    const products = await Product.find({ status: { $ne: false } }).sort({ createdAt: -1 });
    return NextResponse.json({
      products: products.map((product) => product.toJSON()),
    });
  } catch {
    return NextResponse.json({ error: 'Could not load products.' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  if (!isAdminRequest(request)) return unauthorized();
  try {
    await connectDB();
    const submitted = parseProductForm(await request.formData());
    let sku = submitted.sku ?? await generateSku(submitted.category.code);
    if (!new RegExp(`^${submitted.category.code}-\\d{4}$`).test(sku)) {
      return NextResponse.json({ error: 'Generate a valid product code for the selected category.' }, { status: 400 });
    }
    if (await Product.exists({ sku })) {
      sku = await generateSku(submitted.category.code);
    }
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
