import { Suspense } from 'react';
import { EditCategory } from '@/components/admin/categories/category-editor';

type Props = { params: Promise<{ id: string }> };

export default function EditCategoryPage({ params }: Props) {
  return <Suspense><EditCategoryContent params={params} /></Suspense>;
}

async function EditCategoryContent({ params }: Props) {
  const { id } = await params;
  return <EditCategory key={id} id={id} />;
}
