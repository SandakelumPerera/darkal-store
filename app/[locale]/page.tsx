import Hero from '@/components/Home/hero';
import QualityCardsSet from '@/components/Home/quality-cards';
import CategoriesCarousel from '@/components/Home/categories-carousel';
import FeatureCards from '@/components/Home/feature-cards';
import FeaturedProductsSection from '@/components/Home/featured-products-section';
import FeatureBannerBig from '@/components/Home/feature-banner-big';
import OffersCarousel from '@/components/Home/offers-carousel';
import { getOffers } from '@/data/offers';
import { connection } from 'next/server';
import { getSiteConfig } from '@/config/site';
import { Suspense } from 'react';
import { RouteLoading } from '@/components/shared/loading-spinner';

// Retain the existing validation opt-out while the shared locale/session shell
// is audited separately; live sections below have their own streaming boundaries.
export const instant = false;

export default function HomePage() {
  return (
    <>
      <Hero storeName={getSiteConfig().name} />
      <QualityCardsSet />
      <CategoriesCarousel />
      <FeatureCards />
      <Suspense fallback={<RouteLoading />}>
        <FeaturedProductsSection limit={8} />
      </Suspense>
      <FeatureBannerBig />
      <div id="offers">
        <Suspense fallback={<RouteLoading />}><LiveOffers /></Suspense>
      </div>
    </>
  );
}

async function LiveOffers() {
  await connection();
  const offers = (await getOffers()).filter(offer => !offer.expiresAt || Date.parse(offer.expiresAt) > Date.now());
  return <OffersCarousel offers={offers} />;
}
