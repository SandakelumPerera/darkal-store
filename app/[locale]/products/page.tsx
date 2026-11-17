import { connection } from 'next/server';
import { ProductCatalog } from '@/components/products/product-catalog';
import { getProductCatalog, type ProductCatalogOptions } from '@/lib/storefront-products';

const validSorts = new Set<ProductCatalogOptions['sort']>(['default', 'newest', 'price-asc', 'price-desc', 'name-asc', 'name-desc']);

function priceToMinor(value?: string) {
  if (!value) return undefined;
  const price = Number(value);
  return Number.isFinite(price) && price >= 0 ? Math.round(price * 1000) : undefined;
}

export default async function ProductsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ category?: string; search?: string; minPrice?: string; maxPrice?: string; sort?: string; page?: string }> }) {
  await connection();
  const { locale } = await params;
  const query = await searchParams;
  const categories = query.category?.split(',').filter(Boolean) ?? [];
  const sort = validSorts.has(query.sort as ProductCatalogOptions['sort']) ? query.sort as ProductCatalogOptions['sort'] : 'default';
  const minimumPrice = priceToMinor(query.minPrice);
  const maximumPrice = priceToMinor(query.maxPrice);
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const result = await getProductCatalog({ categories, search: query.search, minimumPrice, maximumPrice, sort, page, pageSize: 10 });
  const catalogKey = [categories.join(','), query.search, minimumPrice, maximumPrice, sort, result.page].join('|');

  return <ProductCatalog key={catalogKey} products={result.products} locale={locale} initialCategories={categories} search={query.search} initialMinimumPrice={minimumPrice ?? result.minimumAvailablePrice} initialMaximumPrice={maximumPrice ?? result.maximumAvailablePrice} minimumAvailablePrice={result.minimumAvailablePrice} maximumAvailablePrice={result.maximumAvailablePrice} sort={sort ?? 'default'} page={result.page} pageCount={result.pageCount} total={result.total} />;
}
