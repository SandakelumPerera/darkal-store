import { connection } from 'next/server';
import { ProductCatalog } from '@/components/products/product-catalog';
import { getProductCatalog } from '@/lib/storefront-products';
import { parseCatalogQuery, type CatalogQuery } from '@/data/product-catalog';

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<CatalogQuery>;
};

export default async function ProductsPage({ params, searchParams }: Props) {
  await connection();
  const { locale } = await params;
  const query = parseCatalogQuery(await searchParams);
  const { categories, minimumPrice, maximumPrice, sort } = query;
  const result = await getProductCatalog({ ...query, pageSize: 10 });
  const catalogKey = [
    categories.join(','),
    query.availableOnly,
    query.search,
    minimumPrice,
    maximumPrice,
    sort,
    result.page,
  ].join('|');

  return (
    <ProductCatalog
      key={catalogKey}
      products={result.products}
      locale={locale}
      initialCategories={categories}
      availableOnly={query.availableOnly === true}
      search={query.search}
      initialMinimumPrice={minimumPrice ?? result.minimumAvailablePrice}
      initialMaximumPrice={maximumPrice ?? result.maximumAvailablePrice}
      minimumAvailablePrice={result.minimumAvailablePrice}
      maximumAvailablePrice={result.maximumAvailablePrice}
      sort={sort}
      page={result.page}
      pageCount={result.pageCount}
      total={result.total}
    />
  );
}
