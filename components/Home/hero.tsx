'use client';
import { useLocale, useTranslations } from 'next-intl';

import { useEffect, useState } from 'react';
import Autoplay from 'embla-carousel-autoplay';
import useEmblaCarousel from 'embla-carousel-react';
import Image from 'next/image';
import Link from 'next/link';

import HeroImage1 from '../../app/assets/hero-image-1.webp';
import HeroImage2 from '../../app/assets/hero-image-2.webp';

import { Button } from '../ui/button';
import { ArrowRight } from 'lucide-react';

export default function Hero({ storeName }: { storeName: string }) {
  const t = useTranslations('Hero');
  const locale = useLocale();
  const direction = locale === 'ar' ? 'rtl' : 'ltr';
  const [autoplay] = useState(() =>
    Autoplay({
      delay: 5000,
      stopOnInteraction: false,
    }),
  );
  const [carouselRef, carouselApi] = useEmblaCarousel(
    { direction, loop: true },
    [autoplay],
  );
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!carouselApi) return;

    const updateActiveIndex = () => {
      setActiveIndex(carouselApi.selectedScrollSnap());
    };
    updateActiveIndex();
    carouselApi.on('select', updateActiveIndex);
    carouselApi.on('reInit', updateActiveIndex);

    return () => {
      carouselApi.off('select', updateActiveIndex);
      carouselApi.off('reInit', updateActiveIndex);
    };
  }, [carouselApi]);

  const slides = [
    {
      id: 1,
      image: HeroImage1,
      title: t('slides.1.title', { storeName }),
      description: t('slides.1.description'),
      button: t('slides.1.button'),
      href: `/${locale}/products`,
    },
    {
      id: 2,
      image: HeroImage2,
      title: t('slides.2.title'),
      description: t('slides.2.description'),
      button: t('slides.2.button'),
      href: `/${locale}/products`,
    },
  ];
  return (
    <section
      aria-label="Featured products"
      aria-roledescription="carousel"
      className="relative min-h-[50vh] max-h-[75vh] overflow-hidden"
      dir={direction}
    >
      <div ref={carouselRef} className="overflow-hidden">
        <div className="flex touch-pan-y">
          {slides.map((slide, index) => (
            <div
              key={slide.id}
              inert={index !== activeIndex}
              className="relative min-h-[50vh] h-full w-full shrink-0 bg-brand"
            >
              {/* Image background */}
              <Image
                src={slide.image}
                alt=""
                fill
                priority={index === 0}
                sizes="100vw"
                className="object-cover"
              />

              {/* Gradient overlay */}
              <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent rtl:bg-gradient-to-l" />

              <div className="relative z-10 flex flex-1 min-h-[50vh] items-center justify-start rtl:justify-end p-6 md:p-12 lg:p-20 mx-auto my-0 w-full max-w-[1366px]">
                <div className="flex flex-col gap-4 w-full">
                  <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-5xl font-bold tracking-tight text-white drop-shadow-md leading-tight max-w-xl">
                    {slide.title}
                  </h1>

                  <p className="text-base sm:text-lg text-gray-100 font-medium drop-shadow-sm leading-relaxed mb-2">
                    {slide.description}
                  </p>

                  <Button
                    render={<Link href={slide.href} />}
                    nativeButton={false}
                    className="bg-brand hover:bg-brand-hover text-white font-medium rounded-full px-8 py-6 text-base shadow-lg transition-transform active:scale-95 group border-none w-fit"
                  >
                    <span className="flex items-center gap-2">
                      {slide.button}
                    </span>
                    <ArrowRight className="rtl:-scale-x-100" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-5 z-20 flex justify-center gap-0.5 ">
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            type="button"
            aria-label={slide.title}
            aria-current={index === activeIndex ? 'true' : undefined}
            onClick={() => {
              carouselApi?.scrollTo(index);
              autoplay.reset();
            }}
            className="flex h-6 min-w-6 items-center justify-center rounded-full px-0.5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white"
          >
            <span
              aria-hidden="true"
              className={`h-3 rounded-full motion-safe:transition-[width,background-color] ${
                index === activeIndex ? 'w-6 bg-white' : 'w-3 bg-white/60'
              }`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
