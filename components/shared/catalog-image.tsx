'use client';

import Image from 'next/image';
import { Package } from 'lucide-react';
import { useState } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { catalogImageSource } from '@/data/catalog-image-source';

type Props = {
  src?: string | null;
  previewSrc?: string;
  alt: string;
  sizes: string;
  blurDataURL?: string;
  fallbackSrc?: string;
  preload?: boolean;
  className?: string;
};

// The caller reserves space with an aspect ratio or fixed thumbnail size.
export function CatalogImage({ src, previewSrc, ...props }: Props) {
  const source = previewSrc?.startsWith('blob:') ? previewSrc : catalogImageSource(src);
  return <ImageContent key={source ?? ''} {...props} src={source} />;
}

function ImageContent({ src, alt, sizes, blurDataURL, fallbackSrc, preload, className }: Props) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'failed'>('loading');
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const blur = blurDataURL?.startsWith('data:image/') ? blurDataURL : undefined;
  if (!src || status === 'failed') {
    const fallback = catalogImageSource(fallbackSrc);
    if (fallback && !fallbackFailed) {
      return <Image src={fallback} alt={alt} fill sizes={sizes} className={className} onError={() => setFallbackFailed(true)} />;
    }
    return <span className="absolute inset-0 grid place-items-center text-muted-foreground" role={alt ? 'img' : undefined}
      aria-label={alt || undefined} aria-hidden={!alt || undefined}>
      <Package aria-hidden className="size-1/3 max-h-16 max-w-16" />
    </span>;
  }
  return <>
    {status === 'loading' && !blur && <Skeleton aria-hidden className="pointer-events-none absolute inset-0 rounded-none" />}
    <Image src={src} alt={alt} fill sizes={sizes} preload={preload} unoptimized={src.startsWith('blob:')} className={className}
      placeholder={blur ? 'blur' : 'empty'} blurDataURL={blur} onLoad={() => setStatus('loaded')} onError={() => setStatus('failed')} />
  </>;
}
