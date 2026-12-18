'use client';

import { useState } from 'react';
import { CategoryImage } from '@/components/shared/category-image';
import { useLocale } from 'next-intl';
import Autoplay from 'embla-carousel-autoplay';
import { useCategories } from '@/components/shared/category-provider';
import { Link } from '@/utils/i18n/routing';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

export default function CategoriesCarousel() {
  const categories = useCategories();
  const locale = useLocale() === 'ar' ? 'ar' : 'en';
  const direction = locale === 'ar' ? 'rtl' : 'ltr';
  const [autoplay] = useState(() =>
    Autoplay({
      delay: 2800,
      stopOnMouseEnter: true,
      stopOnInteraction: false,
      stopOnFocusIn: true,
    }),
  );

  if (!Object.keys(categories).length) return null;
  return (
    <section
      className="bg-background py-6 md:py-10"
      aria-label={locale === 'ar' ? 'تسوق حسب الفئة' : 'Shop by category'}
    >
      <div className="mx-auto max-w-[1366px] px-6 sm:px-10">
        <Carousel
          dir={direction}
          opts={{
            direction,
            loop: true,
            align: 'start',
            slidesToScroll: 1,
            duration: 45,
          }}
          plugins={[autoplay]}
        >
          <CarouselContent className="ml-0">
            {Object.entries(categories).map(([slug, category]) => (
              <CarouselItem
                key={slug}
                className="basis-1/2 px-2 sm:basis-1/3 md:basis-1/4 lg:basis-1/5 xl:basis-[14.285714%]"
              >
                <Link
                  href={{ pathname: '/products', query: { category: slug } }}
                  className="group flex h-full flex-col items-center gap-4 rounded-lg px-1 py-2 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="relative size-28 overflow-hidden rounded-full border-4 border-background ring-2 ring-border transition-shadow group-hover:ring-brand-readable md:size-32">
                    <CategoryImage
                      src={category.image}
                      alt=""
                      sizes="128px"
                      blurDataURL={category.imageBlurDataURL}
                      className="object-cover transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                    />
                  </div>
                  <span className="max-w-40 text-sm font-semibold leading-6 text-brand-readable md:text-base">
                    {category.name[locale]}
                  </span>
                </Link>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious
            aria-label={
              locale === 'ar' ? 'الفئات السابقة' : 'Previous categories'
            }
            className="-left-4 top-14 bottom-auto size-10 border-0 bg-brand-readable text-white shadow-md hover:bg-brand-readable/85 hover:text-white rtl:left-auto rtl:-right-4 rtl:rotate-180"
          />
          <CarouselNext
            aria-label={locale === 'ar' ? 'الفئات التالية' : 'Next categories'}
            className="-right-4 top-14 bottom-auto size-10 border-0 bg-brand-readable text-white shadow-md hover:bg-brand-readable/85 hover:text-white rtl:right-auto rtl:-left-4 rtl:rotate-180"
          />
        </Carousel>
      </div>
    </section>
  );
}
