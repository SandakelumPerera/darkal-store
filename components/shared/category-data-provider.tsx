import { connection } from 'next/server';
import { getCategories } from '@/lib/category-data';
import { CategoryProvider } from '@/components/shared/category-provider';

export async function CategoryDataProvider({ children }: { children: React.ReactNode }) {
  await connection();
  return <CategoryProvider categories={await getCategories()}>{children}</CategoryProvider>;
}
