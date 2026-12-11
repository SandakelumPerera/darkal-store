import type { StorefrontProduct } from '@/data/types';
import { normalizeDigits, parseLocalizedNumber } from '@/utils/digits';

export const catalogSorts = [
  { value: 'default', label: 'defaultOrder' },
  { value: 'newest', label: 'newest' },
  { value: 'price-asc', label: 'priceLowHigh' },
  { value: 'price-desc', label: 'priceHighLow' },
  { value: 'name-asc', label: 'nameAZ' },
  { value: 'name-desc', label: 'nameZA' },
] as const;

export type SortOrder = (typeof catalogSorts)[number]['value'];

export function findCatalogSort(value: unknown) {
  return catalogSorts.find(sort => sort.value === value);
}

export type ProductCatalogOptions = {
  categories?: string[];
  availableOnly?: boolean;
  search?: string;
  minimumPrice?: number;
  maximumPrice?: number;
  sort?: SortOrder;
  page?: number;
  pageSize?: number;
};

export type ProductCatalogResult = {
  products: StorefrontProduct[];
  total: number;
  page: number;
  pageCount: number;
  minimumAvailablePrice: number;
  maximumAvailablePrice: number;
};

export type CatalogQuery = {
  category?: string;
  availableOnly?: string;
  search?: string;
  minPrice?: string;
  maxPrice?: string;
  sort?: string;
  page?: string;
};

function priceToMinor(value?: string) {
  if (!value) return undefined;
  const price = parseLocalizedNumber(value);
  return Number.isFinite(price) && price >= 0 ? Math.round(price * 1000) : undefined;
}

export function parseCatalogQuery(query: CatalogQuery) {
  return {
    categories: query.category?.split(',').filter(Boolean) ?? [],
    ...(query.availableOnly === 'true' ? { availableOnly: true } : {}),
    search: query.search,
    minimumPrice: priceToMinor(query.minPrice),
    maximumPrice: priceToMinor(query.maxPrice),
    sort: findCatalogSort(query.sort)?.value ?? 'default',
    page: Math.max(1, Number.parseInt(normalizeDigits(query.page ?? '1'), 10) || 1),
  };
}
