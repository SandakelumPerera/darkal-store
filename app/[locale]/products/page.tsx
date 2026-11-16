import FeaturedProductsSection from '@/components/Home/featured-products-section';

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  return <FeaturedProductsSection showViewAll={false} featuredOnly={false} category={category} />;
}
