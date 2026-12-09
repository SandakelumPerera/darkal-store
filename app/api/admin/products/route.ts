import {
  adminUploadFailure,
  adminUploadGuard,
  catalogCreateId,
  readAdminUploadForm,
} from '@/lib/admin-upload-guard';
import { type NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';

import { isAdminRequest } from '@/lib/admin-user-auth';
import connectDB from '@/lib/mongodb';
import {
  adminProductExists,
  createAdminProduct,
  generateSku,
} from '@/lib/admin-product-data';
import { cachedAdminProducts } from '@/lib/cached-admin-lists';
import { adminCacheScope, invalidateCache } from '@/lib/cache-tags';
import { parseProductForm } from '@/lib/product-form-parser';
import { getAdminCategory } from '@/lib/category-data';
import {
  AdminListQueryError,
  readAdminListQuery,
} from '@/lib/admin-list-query';

function unauthorized() {
  return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
}

export async function GET(request: NextRequest) {
  if (!(await isAdminRequest(request))) return unauthorized();
  try {
    await connectDB();
    const categorySlug = request.nextUrl.searchParams.get('categorySlug');
    if (categorySlug !== null) {
      const category = await getAdminCategory(categorySlug);
      if (!category)
        return NextResponse.json(
          { error: 'Select a valid category.' },
          { status: 400 },
        );
      const productId =
        request.nextUrl.searchParams.get('productId') ?? undefined;
      if (productId && !mongoose.isValidObjectId(productId))
        return NextResponse.json(
          { error: 'Invalid product id.' },
          { status: 400 },
        );
      if (productId && !(await adminProductExists(productId)))
        return NextResponse.json(
          { error: 'Product not found.' },
          { status: 404 },
        );
      return NextResponse.json({
        sku: await generateSku(category.code, productId),
      });
    }
    return NextResponse.json(
      await cachedAdminProducts(
        readAdminListQuery(request.nextUrl.searchParams, 'products'),
        adminCacheScope(request),
      ),
    );
  } catch (error) {
    if (error instanceof AdminListQueryError)
      return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json(
      { error: 'Could not load products.' },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!(await isAdminRequest(request))) return unauthorized();
  const rejected = await adminUploadGuard(request);
  if (rejected) return rejected;
  try {
    await connectDB();
    const submitted = parseProductForm(await readAdminUploadForm(request));
    return NextResponse.json(
      await createAdminProduct(
        submitted,
        await catalogCreateId(request, 'product'),
      ),
      { status: 201 },
    );
  } catch (error) {
    return adminUploadFailure(error, 'invalidRequest');
  }
}
