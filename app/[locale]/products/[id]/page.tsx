import { notFound, redirect } from 'next/navigation';
import { connection } from 'next/server';
import { storefrontProductPath } from '@/lib/storefront-products';
import { getStorefrontProducts } from '@/lib/storefront-products';

export default async function ProductByIdPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  await connection();
  const { locale, id } = await params;
  const product = (await getStorefrontProducts()).find(
    (entry) => entry._id === id,
  );
  if (!product) notFound();
  redirect(storefrontProductPath(product, locale));
}
