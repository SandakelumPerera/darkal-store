import type { SearchProduct } from '@/data/types';
import { NextResponse } from 'next/server';
import { getProductCatalog } from '@/lib/storefront-products';

const maxSearchQueryLength = 200;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const query = searchParams.get('q')?.trim() ?? '';
    if (query.length < 2) return NextResponse.json({ products: [] });
    if (query.length > maxSearchQueryLength) {
      return NextResponse.json({ error: 'Search query is too long.' }, { status: 400 });
    }

    const categorySlug = searchParams.get('category')?.trim() || undefined;
    const { products } = await getProductCatalog({
      search: query,
      categories: categorySlug ? [categorySlug] : undefined,
      page: 1,
      pageSize: 3,
    });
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
  } catch (error) {
    console.error('Product search failed.', error);
    return NextResponse.json({ error: 'Search is temporarily unavailable.' }, { status: 500 });
  }
}
