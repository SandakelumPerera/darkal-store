import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { getProductById } from '@/data/products';
import { formatPrice } from '@/utils/money';

export default async function ProductPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  const { locale, id } = await params;
  const product = await getProductById(id);
  if (!product) notFound();

  const t = await getTranslations({ locale, namespace: 'Featured' });
  const language = locale === 'ar' ? 'ar' : 'en';

  return (
    <div className="mx-auto w-full max-w-[1366px] px-4 py-10 sm:px-6 lg:px-10">
      <Link href={`/${locale}/products`} className="mb-6 inline-flex items-center gap-2 rounded-sm text-sm text-brand-readable underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />{t('backToProducts')}
      </Link>
      <Card className="py-0">
        <CardContent className="grid gap-8 p-5 md:grid-cols-2 md:p-8">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
            <Image src={product.image} alt={product.name[language]} fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover" />
          </div>
          <div className="flex flex-col justify-center gap-5">
            <h1 className="text-3xl font-bold text-brand-readable">{product.name[language]}</h1>
            <p className="text-xl font-semibold text-foreground">
              {formatPrice(product.priceMinor, locale)}
              {product.unit && <span className="ms-2 text-sm font-normal text-muted-foreground">/ {product.unit[language]}</span>}
            </p>
            <p className="text-muted-foreground">{t('demoNotice')}</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
