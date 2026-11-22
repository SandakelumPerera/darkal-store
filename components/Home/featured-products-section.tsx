import Link from 'next/link';
import { cn } from 'cn';
import { buttonVariants } from '@/components/ui/button';
import ProductCard from '@/components/shared/product-card';
import { getStorefrontProducts } from '@/lib/storefront-products';
import { connection } from 'next/server';
import { getLocale, getTranslations } from 'next-intl/server';

export default async function FeaturedProductsSection({
  showViewAll = true,
  featuredOnly = true,
  category,
  limit,
  search,
}: {
  showViewAll?: boolean;
  featuredOnly?: boolean;
  category?: string;
  limit?: number;
  search?: string;
}) {
  await connection();
  const [t, locale, products] = await Promise.all([
    getTranslations('Featured'),
    getLocale(),
    getStorefrontProducts(featuredOnly, limit, search),
  ]);

  console.log(products);

  return (
    <section
      aria-labelledby="featured-products-title"
      className="bg-muted/20 py-8 sm:py-12"
    >
      <div className="mx-auto w-full max-w-[1366px] px-4 sm:px-6 lg:px-10">
        <header className="mb-8">
          <p className="mb-2 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
            {t('eyebrow')}
          </p>
          <h2
            id="featured-products-title"
            className="text-2xl font-bold tracking-tight text-brand-readable sm:text-3xl"
          >
            {t('title')}
          </h2>
          <div aria-hidden="true" className="mt-3 h-0.5 w-12 bg-emerald-500" />
        </header>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {products
            .filter((product) => !category || product.categorySlug === category)
            .map((product) => (
              <li key={product._id} className="min-w-0">
                <ProductCard product={product} locale={locale} />
              </li>
            ))}
        </ul>
        {showViewAll && (
          <div className="mt-10 flex justify-center">
            <Link
              href={`/${locale}/products`}
              className={cn(
                buttonVariants(),
                'min-h-11 rounded-full bg-brand px-7 text-white shadow-sm transition-colors duration-300 hover:bg-brand-hover hover:text-white',
              )}
            >
              {t('viewProducts')}
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
