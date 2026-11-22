'use client';

import { useMemo } from 'react';
import Image from 'next/image';
import Autoplay from 'embla-carousel-autoplay';
import { Package, Share2 } from 'lucide-react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

export function ProductGallery({ images, name, arabic }: { images: string[]; name: string; arabic: boolean }) {
  const autoplay = useMemo(() => Autoplay({ delay: 3500, stopOnInteraction: false, stopOnMouseEnter: true }), []);

  async function shareProduct() {
    try {
      if (navigator.share) {
        await navigator.share({ title: name, url: window.location.href });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        toast.add({ type: 'success', title: arabic ? 'تم نسخ الرابط' : 'Product link copied' });
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast.add({ type: 'error', title: arabic ? 'تعذرت مشاركة المنتج' : 'Could not share product' });
    }
  }

  return (
    <div className="min-w-0">
      <div className="relative overflow-hidden rounded-3xl border bg-white">
        {images.length > 0 ? (
          <Carousel opts={{ loop: true }} plugins={images.length > 1 ? [autoplay] : []} className="w-full" aria-label={arabic ? 'صور المنتج' : 'Product images'}>
            <CarouselContent>
              {images.map((src, index) => (
                <CarouselItem key={src}>
                  <div className="relative aspect-square">
                    <Image unoptimized fill priority={index === 0} src={src} alt={`${name} ${index + 1}`} sizes="(min-width: 1024px) 50vw, 100vw" className="object-contain p-7 sm:p-12" />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            {images.length > 1 && <><CarouselPrevious className="left-3" /><CarouselNext className="right-3" /></>}
          </Carousel>
        ) : <div className="grid aspect-square place-items-center text-muted-foreground"><Package className="size-16" /></div>}
        <Button onClick={shareProduct} className="absolute bottom-4 right-4 rounded-xl bg-brand text-white hover:bg-brand-hover"><Share2 />{arabic ? 'مشاركة المنتج' : 'Share product'}</Button>
      </div>
    </div>
  );
}
