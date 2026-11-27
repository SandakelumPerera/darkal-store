import { Suspense } from 'react';
import { OrderDetail } from '@/components/admin/orders/order-detail';

type Props = { params: Promise<{ reference: string }> };
export default function OrderPage({ params }: Props) {
  return <Suspense><OrderContent params={params} /></Suspense>;
}
async function OrderContent({ params }: Props) {
  const { reference } = await params;
  return <OrderDetail key={reference} reference={reference} />;
}
