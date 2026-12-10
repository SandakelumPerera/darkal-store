import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ArrowLeft } from 'lucide-react';
import { BundleOfferCard } from '@/components/promotions/bundle-offer-card';
import { getOfferById } from '@/data/offers';
import { connection } from 'next/server';

export default async function OfferPage({ params }: { params: Promise<{ locale: string; id: string }> }) {
  await connection();
  const { locale, id } = await params;
  const offer = await getOfferById(id);
  if (!offer) notFound();
  const t = await getTranslations({ locale, namespace: 'Offers' });

  return (
    <div className="mx-auto w-full max-w-[1366px] px-4 py-10 sm:px-6 lg:px-10">
      <Link href={`/${locale}/offers`} className="mb-6 inline-flex items-center gap-2 rounded-sm text-sm text-brand-readable underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">
        <ArrowLeft aria-hidden="true" className="size-4 rtl:-scale-x-100" />{t('back')}
      </Link>
      <h1 className="sr-only">{offer.title[locale === 'ar' ? 'ar' : 'en']}</h1>
      <BundleOfferCard offer={offer} locale={locale} details />
    </div>
  );
}
