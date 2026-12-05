'use client';
import { createContext, useContext } from 'react';
import { categoryFallbackImage, type ManagedCategory } from '@/data/category';

const CategoryContext = createContext<ManagedCategory[]>([]);
export function CategoryProvider({ categories, children }: { categories: ManagedCategory[]; children: React.ReactNode }) {
  return <CategoryContext.Provider value={categories}>{children}</CategoryContext.Provider>;
}
export function useAdminCategories() { return useContext(CategoryContext); }
export function useCategories() {
  return Object.fromEntries(useAdminCategories().filter(category => category.enabled).map(category => [category.slug, {
    ...category, image: category.image || categoryFallbackImage,
  }]));
}
