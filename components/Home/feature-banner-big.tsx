import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

import { Card, CardContent } from '@/components/ui/card';
import BannerImage from '@/app/assets/hero-image-1.webp';

type FeatureBannerBigProps = {
  image?: StaticImageData | string;
  href?: string;
};

export default function FeatureBannerBig({
  image = BannerImage,
  href,
}: FeatureBannerBigProps) {
  const t = useTranslations('Home-Banner');
  const locale = useLocale();

  return (
    <section aria-label={t('title')} className="py-6 sm:py-9">
      <div className="mx-auto w-full max-w-[1366px] px-4 sm:px-6 lg:px-10">
        <Link
          href={`/${locale}/products?category=category-eef76730-c941-4707-9f5d-b533c120895d`}
          aria-label={t('cta')}
          className="group/banner block rounded-3xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-background"
        >
          <Card className="relative isolate overflow-hidden rounded-3xl border-0 bg-brand py-0 shadow-none ring-0">
            <div className="absolute inset-0 -z-20 overflow-hidden">
              <Image
                src={`https://m6ccjh600k.ufs.sh/f/IElmUm3fL8Yvytn12uothoKenOGP5AYLvbfFq2JsNMXzQIg4`}
                alt=""
                fill
                sizes="(min-width: 1366px) 1286px, 100vw"
                className="object-cover object-center transition-transform duration-300 ease-in-out group-hover/banner:scale-105 group-focus-visible/banner:scale-105 "
              />
            </div>
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-gradient-to-r from-brand/80 via-brand/45 to-transparent rtl:bg-gradient-to-l"
            />
            <CardContent className="min-h-[320px] items-start justify-center gap-6 px-6 py-10 text-start sm:min-h-[380px] sm:px-10 lg:px-12">
              <h2 className="max-w-lg text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">
                {t('title')}
              </h2>
              <p className="max-w-lg text-sm font-semibold leading-relaxed text-white/95 sm:text-base">
                {t('description')}
              </p>
              <span className="inline-flex min-h-12 max-w-full items-center justify-center gap-3 rounded-full bg-white px-5 py-3 text-sm font-semibold text-brand shadow-md transition-colors duration-300 group-hover/banner:bg-brand-soft dark:bg-brand-soft dark:text-brand-hover dark:group-hover/banner:bg-white">
                {t('cta')}
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 rtl:-scale-x-100"
                />
              </span>
            </CardContent>
          </Card>
        </Link>
      </div>
    </section>
  );
}
