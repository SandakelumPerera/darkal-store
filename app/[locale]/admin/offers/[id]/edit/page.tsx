import { Suspense } from 'react';
import { OfferEditor } from '@/components/admin/offers/offer-editor';

type Props = { params: Promise<{ id: string }> };

export default function EditOfferPage({ params }: Props) {
  return <Suspense><EditOfferContent params={params} /></Suspense>;
}

async function EditOfferContent({ params }: Props) {
  const { id } = await params;
  return <OfferEditor key={id} id={id} />;
}
