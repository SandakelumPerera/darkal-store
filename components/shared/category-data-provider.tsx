import { connection } from 'next/server';
import { cachedCategories } from '@/lib/cached-categories';
import { CategoryProvider } from '@/components/shared/category-provider';

export async function CategoryDataProvider({ children }: { children: React.ReactNode }) {
  await connection();
  return <CategoryProvider categories={await cachedCategories()}>{children}</CategoryProvider>;
}
