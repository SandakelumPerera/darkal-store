import type { LocalizedText } from '@/data/types';

export type ManagedCategory = {
  _id: string;
  slug: string;
  code: string;
  name: LocalizedText;
  image: string;
  imageBlurDataURL?: string;
  enabled: boolean;
};
