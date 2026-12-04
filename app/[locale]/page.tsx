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

// The home page reads live product and offer data, so it cannot participate in
// Next.js instant-navigation validation as a fully prerendered segment.
export const instant = false;

export default async function HomePage() {
  await connection();
  const offers = await getOffers();
  return (
    <>
      <Hero storeName={getSiteConfig().name} />
      <QualityCardsSet />
      <CategoriesCarousel />
      <FeatureCards />
      <FeaturedProductsSection limit={8} />
      <FeatureBannerBig />
      <div id="offers"><OffersCarousel offers={offers} /></div>
    </>
  );
}
