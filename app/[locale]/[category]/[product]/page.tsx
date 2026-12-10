import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { getStorefrontProducts } from '@/lib/storefront-products';
import { ProductDetails } from '@/components/products/product-details';

export default async function ProductPage({ params }: { params: Promise<{ locale: string; category: string; product: string }> }) {
  await connection();
  const { locale, category, product: slug } = await params;
  const product = (await getStorefrontProducts()).find((entry) => entry.categorySlug === category && entry.slug === slug);
  if (!product) notFound();
  return <ProductDetails product={product} locale={locale} />;
}
