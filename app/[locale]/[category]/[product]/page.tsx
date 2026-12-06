import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cachedStorefrontProducts } from '@/lib/cached-storefront-data';
import { ProductDetails } from '@/components/products/product-details';

export default async function ProductPage({ params }: { params: Promise<{ locale: string; category: string; product: string }> }) {
  await connection();
  const { locale, category, product: slug } = await params;
  const product = (await cachedStorefrontProducts()).find((entry) => entry.categorySlug === category && entry.slug === slug);
  if (!product) notFound();
  return <ProductDetails product={product} locale={locale} />;
}
