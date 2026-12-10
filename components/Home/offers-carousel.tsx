'use client';

import { useEffect, useState } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from 'cn';
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel';
import OfferCard from './offer-card';
import type { Offer } from '@/data/types';

export default function OffersCarousel({ offers }: { offers: Offer[] }) {
  const locale = useLocale();
  const t = useTranslations('Offers');
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const [autoplay] = useState(() => Autoplay({
    delay: 5000,
    stopOnMouseEnter: true,
    stopOnInteraction: false,
    stopOnFocusIn: true,
  }));
  const direction = locale === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    if (!api) return;
    const update = () => setSelected(api.selectedScrollSnap());
    update();
    api.on('select', update);
    api.on('reInit', update);
    return () => { api.off('select', update); api.off('reInit', update); };
  }, [api]);

  if (!offers.length) return null;

  return (
    <section aria-label={t('title')} className="bg-muted/20 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[1366px] px-4 sm:px-6 lg:px-10">
        <Carousel setApi={setApi} plugins={offers.length > 1 ? [autoplay] : []} opts={{ direction, loop: offers.length > 1, duration: 25 }} dir={direction} aria-label={t('title')}>
          <CarouselContent className="ml-0 items-stretch">
            {offers.map((offer, index) => (
              <CarouselItem key={offer._id} className="p-4" inert={index !== selected} aria-label={t('slide', { current: index + 1, total: offers.length })}>
                <OfferCard offer={offer} locale={locale} featured />
              </CarouselItem>
            ))}
          </CarouselContent>
          {offers.length > 1 && (
            <div className="mt-2 flex flex-wrap justify-center" aria-label={t('pagination')}>
              {offers.map((offer, index) => (
                <button key={offer._id} type="button" aria-label={t('goTo', { title: offer.title[locale === 'ar' ? 'ar' : 'en'] })} aria-current={selected === index ? 'true' : undefined} onClick={() => api?.scrollTo(index)} className="flex size-8 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span aria-hidden="true" className={cn('h-2 rounded-full bg-brand-readable/30 transition-[width,background-color] duration-300 motion-reduce:transition-none', selected === index ? 'w-5 bg-brand-readable' : 'w-2')} />
                </button>
              ))}
            </div>
          )}
        </Carousel>
      </div>
    </section>
  );
}
