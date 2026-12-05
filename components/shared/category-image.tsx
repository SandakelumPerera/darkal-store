'use client';
import { useState, type ComponentProps } from 'react';
import Image from 'next/image';
import { categoryFallbackImage } from '@/data/category';

export function CategoryImage({ src, ...props }: ComponentProps<typeof Image>) {
  const [failed, setFailed] = useState<unknown>();
  return <Image {...props} src={!src || failed === src ? categoryFallbackImage : src} onError={() => setFailed(src)} />;
}
