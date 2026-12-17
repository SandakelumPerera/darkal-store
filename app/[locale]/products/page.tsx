import { connection } from 'next/server';
import { ProductCatalog } from '@/components/products/product-catalog';
import { getProductCatalog } from '@/lib/storefront-products';
import { parseCatalogQuery, type CatalogQuery } from '@/data/product-catalog';

type RawSearchParams = Record<string, string | string[] | undefined>;

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<RawSearchParams>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function normalizeCatalogParams(raw: RawSearchParams): CatalogQuery {
  const category = Array.isArray(raw.category)
    ? raw.category.join(',')
    : raw.category;
  return {
    category,
    availableOnly: firstParam(raw.availableOnly),
    search: firstParam(raw.search),
    minPrice: firstParam(raw.minPrice),
    maxPrice: firstParam(raw.maxPrice),
    sort: firstParam(raw.sort),
    page: firstParam(raw.page),
  };
}

export default async function ProductsPage({ params, searchParams }: Props) {
  await connection();
  const { locale } = await params;
  const query = parseCatalogQuery(normalizeCatalogParams(await searchParams));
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
