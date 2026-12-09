import Fallback from '@/app/assets/product-9.webp';
import type { LocalizedText } from '@/data/types';

export const categoryFallbackImage = Fallback.src;
export type ManagedCategory = {
  _id: string;
  slug: string;
  code: string;
  name: LocalizedText;
  image: string;
  imageBlurDataURL?: string;
  enabled: boolean;
  sortOrder: number;
};
