'use client';

import { useState } from 'react';
import { ArrowDownAZ, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import FeaturedProductCard from '@/components/Home/featured-product-card';
import { categories } from '@/data/categories';
import type { StorefrontProduct } from '@/lib/storefront-products';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from '@/components/ui/select';
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination';
import { useRouter } from '@/utils/i18n/routing';

type SortOrder =
  | 'default'
  | 'newest'
  | 'price-asc'
  | 'price-desc'
  | 'name-asc'
  | 'name-desc';
const categoryEntries = Object.entries(categories);
const allCategorySlugs = categoryEntries.map(([slug]) => slug);

export function ProductCatalog({
  products,
  locale,
  initialCategories,
  initialMinimumPrice,
  initialMaximumPrice,
  minimumAvailablePrice,
  maximumAvailablePrice,
  sort,
  page,
  pageCount,
  total,
}: {
  products: StorefrontProduct[];
  locale: string;
  initialCategories: string[];
  search?: string;
  initialMinimumPrice: number;
  initialMaximumPrice: number;
  minimumAvailablePrice: number;
  maximumAvailablePrice: number;
  sort: SortOrder;
  page: number;
  pageCount: number;
  total: number;
}) {
  const t = useTranslations('Catalog');
  const language = locale === 'ar' ? 'ar' : 'en';
  const router = useRouter();
  const currentSearchParams = useSearchParams();
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    initialCategories.length ? initialCategories : allCategorySlugs,
  );
  const [priceRange, setPriceRange] = useState([
    initialMinimumPrice,
    initialMaximumPrice,
  ]);
  const [sortOrder, setSortOrder] = useState<SortOrder>(sort);
  const [minimumPrice, maximumPrice] = priceRange;

  function updateUrl(updates: Record<string, string | undefined>) {
    const parameters = new URLSearchParams(currentSearchParams.toString());
    Object.entries(updates).forEach(([key, value]) =>
      value === undefined ? parameters.delete(key) : parameters.set(key, value),
    );
    router.replace(
      {
        pathname: '/products',
        query: Object.fromEntries(parameters.entries()),
      },
      { scroll: false },
    );
  }

  function toggleCategory(slug: string) {
    const next = selectedCategories.includes(slug)
      ? selectedCategories.filter((category) => category !== slug)
      : [...selectedCategories, slug];
    if (next.length === 0) return;
    setSelectedCategories(next);
    updateUrl({
      category:
        next.length === allCategorySlugs.length ? undefined : next.join(','),
      page: undefined,
    });
  }

  function formatFilterPrice(value: number) {
    return new Intl.NumberFormat(locale === 'ar' ? 'ar-JO' : 'en-JO', {
      style: 'currency',
      currency: 'JOD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value / 1000);
  }

  const sortLabels: Record<SortOrder, string> = {
    default: t('defaultOrder'),
    newest: t('newest'),
    'price-asc': t('priceLowHigh'),
    'price-desc': t('priceHighLow'),
    'name-asc': t('nameAZ'),
    'name-desc': t('nameZA'),
  };
  const pageNumbers = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  ).filter(
    (number) =>
      number === 1 || number === pageCount || Math.abs(number - page) <= 2,
  );

  return (
    <main className="bg-muted/20 py-6 sm:py-10">
      <div className="mx-auto grid w-full max-w-[1366px] gap-6 px-4 sm:px-6 lg:grid-cols-[17rem_minmax(0,1fr)] lg:px-10">
        <aside className="h-fit rounded-3xl border bg-card p-5 shadow-sm lg:sticky lg:top-40 lg:max-h-[calc(100vh-11rem)]">
          <div className="flex items-center gap-2 text-brand-readable">
            <SlidersHorizontal className="size-5" />
            <h1 className="text-lg font-bold">{t('filters')}</h1>
          </div>

          <section
            className="mt-6"
            aria-labelledby="product-categories-heading"
          >
            <h2
              id="product-categories-heading"
              className="mb-3 font-bold text-brand-readable"
            >
              {t('categories')}
            </h2>
            <div className="max-h-40 space-y-1 overflow-y-auto pe-2">
              <label
                className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${selectedCategories.length === allCategorySlugs.length ? 'bg-brand-readable text-background' : 'hover:bg-muted'}`}
              >
                <input
                  type="checkbox"
                  checked={
                    selectedCategories.length === allCategorySlugs.length
                  }
                  onChange={() => {
                    setSelectedCategories(allCategorySlugs);
                    updateUrl({ category: undefined, page: undefined });
                  }}
                  className="size-4 rounded accent-[#74173f]"
                />
                <span>{t('all')}</span>
              </label>
              {categoryEntries.map(([slug, item]) => (
                <label
                  key={slug}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${selectedCategories.includes(slug) ? 'bg-brand-soft text-brand-readable' : 'hover:bg-muted'}`}
                >
                  <input
                    type="checkbox"
                    checked={selectedCategories.includes(slug)}
                    onChange={() => toggleCategory(slug)}
                    className="size-4 rounded accent-[#74173f]"
                  />
                  <span>{item.name[language]}</span>
                </label>
              ))}
            </div>
          </section>

          <section
            className="mt-6 border-t pt-5"
            aria-labelledby="price-range-heading"
          >
            <h2
              id="price-range-heading"
              className="font-bold text-brand-readable"
            >
              {t('priceRange')}
            </h2>
            <Slider
              aria-label={t('priceRange')}
              className="mt-6"
              min={minimumAvailablePrice}
              max={maximumAvailablePrice}
              step={10}
              value={priceRange}
              onValueChange={(value) =>
                setPriceRange(
                  typeof value === 'number'
                    ? [value, value]
                    : Array.from(value),
                )
              }
              onValueCommitted={(value) => {
                const range =
                  typeof value === 'number'
                    ? [value, value]
                    : Array.from(value);
                updateUrl({
                  minPrice: (range[0] / 1000).toFixed(2),
                  maxPrice: (range[1] / 1000).toFixed(2),
                  page: undefined,
                });
              }}
            />
            <div className="mt-4 flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
              <span>
                <span className="sr-only">{t('minimum')}: </span>
                {formatFilterPrice(minimumPrice)}
              </span>
              <span>
                <span className="sr-only">{t('maximum')}: </span>
                {formatFilterPrice(maximumPrice)}
              </span>
            </div>
          </section>
        </aside>

        <div className="min-w-0">
          <div className="sticky top-40 z-20 mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-background/95 px-5 py-4 shadow-sm backdrop-blur">
            <div>
              <h2 className="text-xl font-bold text-brand-readable">
                {selectedCategories.length === 1
                  ? categories[selectedCategories[0] as keyof typeof categories]
                      ?.name[language]
                  : t('allProducts')}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('resultCount', { count: total })}
              </p>
            </div>
            <div className="flex items-center gap-2 text-sm font-semibold text-brand-readable">
              <ArrowDownAZ className="size-4" />
              <span>{t('sortBy')}</span>
              <Select
                value={sortOrder}
                onValueChange={(value) => {
                  const next = value as SortOrder;
                  setSortOrder(next);
                  updateUrl({
                    sort: next === 'default' ? undefined : next,
                    page: undefined,
                  });
                }}
              >
                <SelectTrigger
                  aria-label={t('sortBy')}
                  className="min-w-44 rounded-full bg-background"
                >
                  <span className="truncate">{sortLabels[sortOrder]}</span>
                </SelectTrigger>
                <SelectContent align="end">
                  <SelectItem value="default">{t('defaultOrder')}</SelectItem>
                  <SelectItem value="newest">{t('newest')}</SelectItem>
                  <SelectItem value="price-asc">{t('priceLowHigh')}</SelectItem>
                  <SelectItem value="price-desc">
                    {t('priceHighLow')}
                  </SelectItem>
                  <SelectItem value="name-asc">{t('nameAZ')}</SelectItem>
                  <SelectItem value="name-desc">{t('nameZA')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {products.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
              {products.map((product) => (
                <li key={product._id} className="min-w-0">
                  <FeaturedProductCard product={product} locale={locale} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-3xl border bg-card px-6 py-16 text-center text-muted-foreground">
              {t('noProducts')}
            </div>
          )}
          {pageCount > 1 && (
            <Pagination className="mt-10">
              <PaginationContent>
                <PaginationItem>
                  <PaginationPrevious
                    href="#"
                    text={t('previous')}
                    aria-disabled={page === 1}
                    className={
                      page === 1 ? 'pointer-events-none opacity-50' : ''
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      updateUrl({ page: String(page - 1) });
                    }}
                  />
                </PaginationItem>
                {pageNumbers.map((pageNumber, index) => (
                  <span key={pageNumber} className="contents">
                    {index > 0 && pageNumber - pageNumbers[index - 1] > 1 && (
                      <PaginationItem>
                        <PaginationEllipsis />
                      </PaginationItem>
                    )}
                    <PaginationItem>
                      <PaginationLink
                        href="#"
                        isActive={pageNumber === page}
                        onClick={(event) => {
                          event.preventDefault();
                          updateUrl({
                            page:
                              pageNumber === 1 ? undefined : String(pageNumber),
                          });
                        }}
                      >
                        {pageNumber}
                      </PaginationLink>
                    </PaginationItem>
                  </span>
                ))}
                <PaginationItem>
                  <PaginationNext
                    href="#"
                    text={t('next')}
                    aria-disabled={page === pageCount}
                    className={
                      page === pageCount ? 'pointer-events-none opacity-50' : ''
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      updateUrl({ page: String(page + 1) });
                    }}
                  />
                </PaginationItem>
              </PaginationContent>
            </Pagination>
          )}
        </div>
      </div>
    </main>
  );
}
