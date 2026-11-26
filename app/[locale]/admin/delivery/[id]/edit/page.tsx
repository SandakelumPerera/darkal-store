import { Suspense } from 'react';
import { EditDeliveryCity } from '@/components/admin/delivery/delivery-editor';

type Props = { params: Promise<{ id: string }> };

export default function EditCityPage({ params }: Props) {
  return <Suspense><EditCityContent params={params} /></Suspense>;
}

async function EditCityContent({ params }: Props) {
  const { id } = await params;
  return <EditDeliveryCity key={id} id={id} />;
}
