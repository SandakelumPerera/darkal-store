import { Suspense } from 'react';
import { EditDiscountCode } from '@/components/admin/discount-codes/discount-code-editor';

type Props = { params: Promise<{ id: string }> };

export default function EditDiscountCodePage({ params }: Props) {
  return <Suspense><EditDiscountCodeContent params={params} /></Suspense>;
}

async function EditDiscountCodeContent({ params }: Props) {
  const { id } = await params;
  return <EditDiscountCode key={id} id={id} />;
}
