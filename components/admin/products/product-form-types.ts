export type { AdminProduct as Product } from '@/data/admin-product';
export type { Locale } from '@/utils/i18n/routing';

export type PriceOption = {
  id: number;
  quantity: string;
  price: string;
  enabled: boolean;
  percentage: string;
  indefinite: boolean;
  expiry: string;
};

export type ProductFormState = {
  sku: string;
  skuChangeConfirmed?: boolean;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  categorySlug: string;
  options: PriceOption[];
  images: File[];
  existingImages: string[];
  notesEn: string;
  notesAr: string;
  featured: boolean;
  availability: boolean;
};

export type UpdateOption = <K extends keyof PriceOption>(id: number, key: K, value: PriceOption[K]) => void;
