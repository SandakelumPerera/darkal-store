'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Autoplay from 'embla-carousel-autoplay';
import { Package, Share2 } from 'lucide-react';
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious, type CarouselApi } from '@/components/ui/carousel';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/toast';

export function ProductGallery({ images, name, arabic }: { images: string[]; name: string; arabic: boolean }) {
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [autoplay] = useState(() => Autoplay({ delay: 5000, stopOnInteraction: false,
    stopOnMouseEnter: true, stopOnFocusIn: true }));

  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (!api) return;
    const update = () => setSelected(api.selectedScrollSnap());
    update(); api.on('select', update); api.on('reInit', update);
    return () => { api.off('select', update); api.off('reInit', update); };
  }, [api]);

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
          <Carousel setApi={setApi} opts={{ loop: images.length > 1, direction: arabic ? 'rtl' : 'ltr' }}
            plugins={images.length > 1 && !reducedMotion ? [autoplay] : []} className="w-full"
            dir={arabic ? 'rtl' : 'ltr'} aria-label={arabic ? 'صور المنتج' : 'Product images'}>
            <CarouselContent>
              {images.map((src, index) => (
                <CarouselItem key={src}>
                  <div className="relative aspect-square">
                    <Image fill priority={index === 0} src={src} alt={`${name} ${index + 1}`}
                      sizes="(min-width: 1366px) 640px, (min-width: 1024px) 50vw, 100vw" className="object-contain p-7 sm:p-12" />
                  </div>
                </CarouselItem>
              ))}
            </CarouselContent>
            {images.length > 1 && <><CarouselPrevious className="left-3" /><CarouselNext className="right-3" /></>}
            {images.length > 1 && <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-background/85 p-1" aria-label={arabic ? 'اختيار الصورة' : 'Choose image'}>
              {images.map((src, index) => <button key={src} type="button" aria-label={arabic ? `الصورة ${index + 1}` : `Image ${index + 1}`}
                aria-current={selected === index ? 'true' : undefined} onClick={() => { api?.scrollTo(index); autoplay.reset(); }}
                className="flex size-7 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-ring">
                <span className={selected === index ? 'size-2 rounded-full bg-brand-readable' : 'size-2 rounded-full bg-muted-foreground/50'} />
              </button>)}
            </div>}
          </Carousel>
        ) : <div className="grid aspect-square place-items-center text-muted-foreground"><Package className="size-16" /></div>}
        <Button onClick={shareProduct} className="absolute bottom-4 right-4 rounded-xl bg-brand text-white hover:bg-brand-hover"><Share2 />{arabic ? 'مشاركة المنتج' : 'Share product'}</Button>
      </div>
    </div>
  );
}
