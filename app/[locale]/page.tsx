import Hero from '@/components/Home/hero';
import QualityCardsSet from '@/components/Home/quality-cards';
import CategoriesCarousel from '@/components/Home/categories-carousel';
import FeatureCards from '@/components/Home/feature-cards';
import FeaturedProductsSection from '@/components/Home/featured-products-section';
import FeatureBannerBig from '@/components/Home/feature-banner-big';
import OffersCarousel from '@/components/Home/offers-carousel';
import { getOffers } from '@/data/offers';

export default async function HomePage() {
  const offers = await getOffers();
  return (
    <>
      <Hero />
      <QualityCardsSet />
      <CategoriesCarousel />
      <FeatureCards />
      <FeaturedProductsSection limit={8} />
      <FeatureBannerBig />
      <div id="offers"><OffersCarousel offers={offers} /></div>
    </>
  );
}
