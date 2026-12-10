import { getPageMetadata } from '@/lib/page-metadata';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { getOffers } from '@/data/offers';
import { BundleOfferCard } from '@/components/promotions/bundle-offer-card';

type Props = {
  params: Promise<{ locale: string }>;
};

export function generateMetadata() {
  return getPageMetadata('offers');
}

export default async function OffersPage({ params }: Props) {
  await connection();
  const { locale } = await params;
  const [t, offers] = await Promise.all([
    getTranslations({ locale, namespace: 'Promotions' }),
    getOffers().then(offers => offers.filter(offer => !offer.expiresAt || Date.parse(offer.expiresAt) > Date.now())),
  ]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-10 px-4 py-10 sm:px-6">
      <header className="max-w-2xl space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('intro')}</p>
      </header>
      {!!offers.length && (
        <section aria-label={offers[0].title[locale === 'ar' ? 'ar' : 'en']}>
          <BundleOfferCard offer={offers[0]} locale={locale} featured />
        </section>
      )}
      {/* <section className="space-y-5" aria-labelledby="active-offers">
        <h2 id="active-offers" className="text-2xl font-semibold">
          {t('activeOffers')}
        </h2>
        {offers.length > 1 ? (
          <div className="flex flex-col gap-6">
            {offers.slice(1).map((offer) => (
              <BundleOfferCard key={offer._id} offer={offer} locale={locale} featured />
            ))}
          </div>
        ) : !offers.length ? (
          <p className="rounded-2xl border bg-card p-6 text-muted-foreground">
            {t('noOffers')}
          </p>
        ) : null}
      </section> */}
    </main>
  );
}
