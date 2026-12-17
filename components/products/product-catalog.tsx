'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowDownAZ, SlidersHorizontal } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import ProductCard from '@/components/shared/product-card';
import { ProductImageDisclaimer } from '@/components/shared/product-image-disclaimer';
import { useCategories } from '@/components/shared/category-provider';
import type { StorefrontProduct } from '@/data/types';
import {
  catalogSorts,
  findCatalogSort,
  type SortOrder,
} from '@/data/product-catalog';
import { formatPrice } from '@/utils/money';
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

export function ProductCatalog({
  products,
  locale,
  initialCategories,
  availableOnly,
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
  availableOnly: boolean;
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
  const categories = useCategories();
  const categoryEntries = Object.entries(categories);
  const allCategorySlugs = categoryEntries.map(([slug]) => slug);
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
  const categoryListRef = useRef<HTMLDivElement>(null);
  const selectedCategoryRef = useRef<HTMLLabelElement>(null);

  useEffect(() => {
    if (initialCategories.length === 0) return;

    const scrollSelectedIntoView = () => {
      const container = categoryListRef.current;
      const target = selectedCategoryRef.current;
      if (!container || !target) return;

      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      if (containerRect.height === 0 || targetRect.height === 0) return;

      const isVisible =
        targetRect.top >= containerRect.top &&
        targetRect.bottom <= containerRect.bottom;
      if (isVisible) return;

      const offsetTop = targetRect.top - containerRect.top + container.scrollTop;
      const centeredTop =
        offsetTop - (container.clientHeight - target.clientHeight) / 2;
      container.scrollTop = Math.max(0, centeredTop);
    };

    scrollSelectedIntoView();
    const frameId = requestAnimationFrame(scrollSelectedIntoView);
    return () => cancelAnimationFrame(frameId);
  }, [initialCategories]);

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

  const selectedSort = findCatalogSort(sortOrder) ?? catalogSorts[0];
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
            <div
              ref={categoryListRef}
              className="max-h-40 space-y-1 overflow-y-auto pe-2"
            >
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
                  ref={
                    slug === initialCategories[0]
                      ? selectedCategoryRef
                      : undefined
                  }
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

          <section className="mt-5 border-t pt-5">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-muted">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(event) =>
                  updateUrl({
                    availableOnly: event.currentTarget.checked
                      ? 'true'
                      : undefined,
                    page: undefined,
                  })
                }
                className="size-4 rounded accent-[#74173f]"
              />
              <span>{t('availableOnly')}</span>
            </label>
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
              step={1}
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
                  minPrice: (range[0] / 1000).toFixed(3),
                  maxPrice: (range[1] / 1000).toFixed(3),
                  page: undefined,
                });
              }}
            />
            <div className="mt-4 flex items-center justify-between gap-3 text-xs font-medium text-muted-foreground">
              <span>
                <span className="sr-only">{t('minimum')}: </span>
                {formatPrice(minimumPrice, locale)}
              </span>
              <span>
                <span className="sr-only">{t('maximum')}: </span>
                {formatPrice(maximumPrice, locale)}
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
                  const next = findCatalogSort(value)?.value;
                  if (!next) return;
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
                  <span className="truncate">{t(selectedSort.label)}</span>
                </SelectTrigger>
                <SelectContent align="end">
                  {catalogSorts.map((order) => (
                    <SelectItem key={order.value} value={order.value}>
                      {t(order.label)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <ProductImageDisclaimer className="mb-4" />
          {products.length ? (
            <ul className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
              {products.map((product) => (
                <li key={product._id} className="min-w-0">
                  <ProductCard product={product} locale={locale} />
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
                    tabIndex={page === 1 ? -1 : undefined}
                    className={
                      page === 1 ? 'pointer-events-none opacity-50' : ''
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (page <= 1) return;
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
                    tabIndex={page === pageCount ? -1 : undefined}
                    className={
                      page === pageCount ? 'pointer-events-none opacity-50' : ''
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      if (page >= pageCount) return;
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
