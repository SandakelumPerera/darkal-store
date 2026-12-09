import type { ComponentProps } from 'react';
import { CatalogImage } from '@/components/shared/catalog-image';
import { categoryFallbackImage } from '@/data/category';

export function CategoryImage(props: Omit<ComponentProps<typeof CatalogImage>, 'fallbackSrc'>) {
  return <CatalogImage {...props} fallbackSrc={categoryFallbackImage} />;
}
