import type { SearchProduct } from '@/data/types';
import { NextResponse } from 'next/server';
import { cachedStorefrontProducts } from '@/lib/cached-storefront-data';
import { getAdminCategory } from '@/lib/category-data';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) return NextResponse.json({ products: [] });

  const categorySlug = searchParams.get('category');
  const category = categorySlug ? await getAdminCategory(categorySlug) : undefined;
  const products = await cachedStorefrontProducts(false, 5, category?.name.en ?? query);
  return NextResponse.json({
    products: products.map((product): SearchProduct => ({
      id: product._id,
      name: product.name,
      image: product.image,
      pricing: product.options[0] && product.optionPricing?.[product.options[0][0]],
      priceMinor: product.priceMinor,
      path: `/${product.categorySlug}/${product.slug}`,
    })),
  });
}
