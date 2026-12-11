import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowRight, Tag } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Card, CardContent } from '@/components/ui/card';
import NutsImage from '@/app/assets/hero-image-1.webp';
import SpicesImage from '@/app/assets/hero-image-2.webp';

type FeatureCardsProps = {
  nutsImage?: StaticImageData | string;
  spicesImage?: StaticImageData | string;
};

export default function FeatureCards({
  nutsImage = NutsImage,
  spicesImage = SpicesImage,
}: FeatureCardsProps) {
  const t = useTranslations('FeatureCards');
  const locale = useLocale();
  const features = [
    {
      key: 'oil',
      image: `https://m6ccjh600k.ufs.sh/f/IElmUm3fL8YvU5GMbZfIHABmSftFJ1lLPi230pxVjuzOT4MI`,
      href: `/${locale}/products?category=category-4d1a66bd-1a14-4548-8ade-2b3fa0b6eaef`,
      badge: 'bg-emerald-600',
    },
    {
      key: 'natural',
      image: `https://m6ccjh600k.ufs.sh/f/IElmUm3fL8YvcuKQzkh5IDLigUfJzClT3Kpyb8X9x7SoMVdj`,
      href: `/${locale}/products?category=category-f54ed480-921d-4315-8b85-7ffb680158d6`,
      badge: 'bg-brand',
    },
  ] as const;

  return (
    <section aria-label={t('label')} className="py-6 sm:py-9">
      <div className="mx-auto grid w-full max-w-[1366px] grid-cols-1 gap-5 px-4 sm:px-6 md:grid-cols-2 md:gap-6 lg:px-10">
        {features.map(({ key, image, href, badge }) => (
          <Link
            key={key}
            href={href}
            aria-label={t(`${key}.linkLabel`)}
            className="group/feature block rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
          >
            {/* Added overflow-hidden directly to the Card wrapper */}
            <Card className="relative isolate h-full overflow-hidden rounded-3xl bg-brand border-none shadow-none">
              {/* Image Container with smooth transition and scale transform */}
              <div className="absolute inset-0 overflow-hidden -z-20">
                <Image
                  src={image}
                  alt=""
                  fill
                  sizes="(min-width: 1366px) 631px, (min-width: 768px) 50vw, 100vw"
                  className="object-cover transition-transform duration-300 ease-in-out group-hover/feature:scale-110 group-focus-visible/feature:scale-110 "
                />
              </div>

              {/* Gradient Overlay */}
              <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-gradient-to-r from-brand/85 via-brand/50 to-black/20 rtl:bg-gradient-to-l"
              />

              {/* Card Content structured with absolute/flex spacing so it sits cleanly on top */}
              <CardContent className="relative z-10 flex flex-col justify-between min-h-[340px] p-6 text-start sm:min-h-[365px] sm:p-8">
                <div>
                  <span
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold shadow-md text-white sm:text-sm ${badge}`}
                  >
                    <Tag aria-hidden="true" className="size-4" />
                    {t(`${key}.badge`)}
                  </span>
                </div>

                <div className="my-auto max-w-md space-y-3 py-6">
                  <h2 className="text-3xl font-extrabold leading-[1.1] tracking-tight text-white lg:text-4xl">
                    {t(`${key}.title`)}
                  </h2>
                  <p className="text-base font-semibold leading-relaxed text-white/95 lg:text-lg lg:leading-[1.4]">
                    {t(`${key}.description`)}
                  </p>
                </div>

                <div>
                  <span className="inline-flex min-h-12 items-center justify-center gap-3 rounded-full bg-white px-6 py-3 text-sm font-semibold text-brand shadow-md transition-colors duration-300 group-hover/feature:bg-brand-soft dark:bg-brand-soft dark:text-brand-hover dark:group-hover/feature:bg-white sm:text-base">
                    {t('explore')}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-5 rtl:-scale-x-100"
                    />
                  </span>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </section>
  );
}
