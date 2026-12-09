import type { LocalizedText } from '@/data/types';
import type { CatalogImage } from '@/data/product-images';

export type SerializedDiscount = { percentage: number; isActive: boolean; startsAt?: string | null; expiresAt: string | null };
export type SerializedDiscountMap = Record<string, SerializedDiscount>;

export type AdminProduct = {
  _id: string;
  sku: string;
  name?: LocalizedText;
  description: LocalizedText;
  category: LocalizedText;
  categoryId?: string;
  categorySlug?: string;
  featured: boolean;
  availability: boolean;
  status?: boolean;
  available_options: Record<string, number>;
  optionDiscounts?: SerializedDiscountMap;
  image?: CatalogImage;
  additional_notes?: LocalizedText | string;
};
