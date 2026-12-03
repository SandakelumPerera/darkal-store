import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { getOffers } from '@/data/offers';
import { getPublicDiscountCodes } from '@/data/public-discount-codes';
import OfferCard from '@/components/Home/offer-card';
import { DiscountCodeCard } from '@/components/promotions/discount-code-card';

export default async function PromotionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  await connection();
  const { locale } = await params;
  const [t, offers, codes] = await Promise.all([
    getTranslations({ locale, namespace: 'Promotions' }),
    getOffers(),
    getPublicDiscountCodes(),
  ]);
  return (
    <main className="mx-auto w-full max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <header className="max-w-2xl space-y-2">
        <h1 className="text-3xl font-bold sm:text-4xl">{t('title')}</h1>
        <p className="text-muted-foreground">{t('intro')}</p>
      </header>
      <section className="space-y-5" aria-labelledby="active-offers">
        <h2 id="active-offers" className="text-2xl font-semibold">
          {t('activeOffers')}
        </h2>
        {offers.length ? (
          <div className="grid gap-6 lg:grid-cols-2">
            {offers.map((offer) => (
              <OfferCard key={offer._id} offer={offer} locale={locale} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border bg-card p-6 text-muted-foreground">
            {t('noOffers')}
          </p>
        )}
      </section>
      {/* <section className="space-y-5" aria-labelledby="discount-codes">
        <h2 id="discount-codes" className="text-2xl font-semibold">
          {t('discountCodes')}
        </h2>
        {codes.length ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {codes.map((code) => (
              <DiscountCodeCard key={code.code} discount={code} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border bg-card p-6 text-muted-foreground">
            {t('noCodes')}
          </p>
        )}
      </section> */}
    </main>
  );
}
