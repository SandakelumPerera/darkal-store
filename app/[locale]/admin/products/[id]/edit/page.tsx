import { Suspense } from 'react';
import { EditProduct } from '@/components/admin/products/product-editor';

type Props = { params: Promise<{ id: string }> };

export default function EditProductPage({ params }: Props) {
  return <Suspense><EditProductContent params={params} /></Suspense>;
}

async function EditProductContent({ params }: Props) {
  const { id } = await params;
  return <EditProduct id={id} />;
}
