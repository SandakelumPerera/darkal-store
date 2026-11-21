import { NextResponse } from 'next/server';
import { getStorefrontProducts } from '@/lib/storefront-products';
import { getAdminCategory } from '@/data/admin-categories';

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (query.length < 2) return NextResponse.json({ products: [] });

  const categorySlug = new URL(request.url).searchParams.get('category');
  const category = categorySlug ? getAdminCategory(categorySlug) : undefined;
  const products = await getStorefrontProducts(false, 5, category?.name.en ?? query);
  return NextResponse.json({
    products: products.map((product) => ({
      id: product._id,
      name: product.name,
      image: product.image,
      pricing: product.options[0] && product.optionPricing?.[product.options[0][0]],
      priceMinor: product.priceMinor,
      path: `/${product.categorySlug}/${product.slug}`,
    })),
  });
}
