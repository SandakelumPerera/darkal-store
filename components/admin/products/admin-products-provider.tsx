'use client';

import { createContext, useCallback, useContext, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { ColumnFiltersState, SortingState } from '@tanstack/react-table';
import type { AdminProduct } from '@/data/admin-product';
import { listProducts } from './product-api';

type ProductListView = {
  search: string;
  filters: ColumnFiltersState;
  sorting: SortingState;
};

type ProductsContext = {
  products: AdminProduct[] | null;
  loadError: Error | null;
  loadProducts: () => void;
  retryProducts: () => void;
  updateProducts: (update: (current: AdminProduct[]) => AdminProduct[]) => void;
  view: ProductListView;
  setView: Dispatch<SetStateAction<ProductListView>>;
};

const Context = createContext<ProductsContext | null>(null);

export function AdminProductsProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [loadError, setLoadError] = useState<Error | null>(null);
  const [view, setView] = useState<ProductListView>({ search: '', filters: [], sorting: [] });
  const request = useRef<Promise<void> | null>(null);

  const loadProducts = useCallback(() => {
    request.current ??= listProducts()
      .then(({ products }) => {
        setProducts(products ?? []);
        setLoadError(null);
      })
      .catch((caught: unknown) => {
        request.current = null;
        setLoadError(caught instanceof Error ? caught : new Error());
      });
  }, []);

  function retryProducts() {
    setLoadError(null);
    loadProducts();
  }

  const updateProducts = useCallback((update: (current: AdminProduct[]) => AdminProduct[]) => {
    // Apply mutations after any in-flight list snapshot has been stored.
    void request.current?.then(() => setProducts((current) => current && update(current)));
  }, []);

  return <Context value={{ products, loadError, loadProducts, retryProducts, updateProducts, view, setView }}>{children}</Context>;
}

export function useAdminProducts() {
  const context = useContext(Context);
  if (!context) throw new Error('Admin products require an admin workspace.');
  return context;
}
