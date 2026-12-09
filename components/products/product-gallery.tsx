'use client';

import { useTranslations } from 'next-intl';
import { Share2 } from 'lucide-react';
import { CatalogImage } from '@/components/shared/catalog-image';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

export function ProductGallery({
  image,
  blurDataURL,
  name,
  arabic,
}: {
  image: string;
  blurDataURL?: string;
  name: string;
  arabic: boolean;
}) {
  const t = useTranslations('product');

  async function shareProduct() {
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.add({
          type: 'success',
          title: arabic ? 'تم نسخ الرابط' : 'Product link copied',
        });
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.add({
        type: 'error',
        title: arabic ? 'تعذرت مشاركة المنتج' : 'Could not share product',
      });
    }
  }

  return (
    <div className="min-w-0">
      <div className="relative aspect-square overflow-hidden rounded-3xl border bg-white">
        <CatalogImage
          src={image}
          blurDataURL={blurDataURL}
          alt={name}
          preload
          sizes="(min-width: 1366px) 620px, (min-width: 1024px) 50vw, 100vw"
          className="object-contain p-7 sm:p-12"
        />
        <Button
          onClick={shareProduct}
          className="absolute bottom-4 end-4 rounded-xl bg-brand text-white hover:bg-brand-hover"
        >
          <Share2 data-icon="inline-start" />
          {arabic ? 'مشاركة المنتج' : 'Share product'}
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {t('imageDisclaimer')}
      </p>
    </div>
  );
}
