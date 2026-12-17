'use client';

import { useEffect, useState } from 'react';
import { normalizeDigits } from '@/utils/digits';
import { useCategories } from '@/components/shared/category-provider';
import type { SearchProduct } from '@/data/types';

export function useProductSearch() {
  const categories = useCategories();
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<SearchProduct[]>([]);
  const [searching, setSearching] = useState(false);
  const term = query.trim();
  const normalizedTerm = term.toLocaleLowerCase();
  const matches =
    term.length >= 2
      ? Object.entries(categories).filter(([, category]) =>
          Object.values(category.name).some((name) =>
            name.toLocaleLowerCase().includes(normalizedTerm) || normalizedTerm.includes(name.toLocaleLowerCase()),
          ),
        ).slice(0, 2)
      : [];
  const matchedCategory = matches[0]?.[0];
  const exactCategory = term.length >= 2
    ? Object.entries(categories).find(([, category]) =>
        Object.values(category.name).some((name) => name.toLocaleLowerCase() === normalizedTerm),
      )?.[0]
    : undefined;

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      try {
        const categoryParameter = matchedCategory ? `&category=${encodeURIComponent(matchedCategory)}` : '';
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}${categoryParameter}`, { signal: controller.signal });
        const body: { products?: SearchProduct[] } = await response.json();
        if (response.ok) setProducts(body.products ?? []);
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setProducts([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 250);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [term, matchedCategory]);

  function updateQuery(value: string) {
    value = normalizeDigits(value);
    setQuery(value);
    const nextTerm = value.trim();
    if (nextTerm !== term) {
      setProducts([]);
      setSearching(nextTerm.length >= 2);
    }
  }

  return { query, updateQuery, term, matches, exactCategory, products, searching };
}
