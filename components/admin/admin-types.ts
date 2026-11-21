import type { IOptionDiscount } from '@/utils/option-pricing';

export type SerializedDiscount = Omit<IOptionDiscount, 'expiresAt'> & { expiresAt: string | null };
export type SerializedDiscountMap = Record<string, SerializedDiscount>;

export type Locale = 'en' | 'ar';

export type Product = {
  _id: string;
  sku: string;
  name?: { en: string; ar: string };
  description: { en: string; ar: string };
  category: { en: string; ar: string };
  featured: boolean;
  availability: boolean;
  status?: boolean;
  available_options: Record<string, number>;
  optionDiscounts?: SerializedDiscountMap;
  product_image_urls: string[];
  additional_notes?: { en: string; ar: string } | string;
};

export type PriceOption = { id: number; quantity: string; price: string; enabled: boolean; percentage: string; indefinite: boolean; expiry: string };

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

let optionId = 1;

export function createPriceOption(quantity = '', price = '', discount?: SerializedDiscount): PriceOption {
  const parsedDate = discount?.expiresAt ? new Date(discount.expiresAt) : null;
  const date = parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate : null;
  const localDate = date && new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return {
    id: optionId++,
    quantity,
    price,
    enabled: discount?.isActive === true,
    percentage: discount ? String(discount.percentage) : '',
    indefinite: !date,
    expiry: localDate?.toISOString().slice(0, 16) ?? '',
  };
}

export function createOptionDiscountPayload(options: PriceOption[]): SerializedDiscountMap {
  const discounts: SerializedDiscountMap = {};

  for (const option of options) {
    const key = option.quantity.trim();
    const percentage = Number(option.percentage);
    if (!key || !Number.isInteger(percentage) || percentage < 1 || percentage > 99) continue;

    const expiresAt = option.indefinite ? null : new Date(option.expiry);
    if (expiresAt && !Number.isFinite(expiresAt.getTime())) continue;

    discounts[key] = {
      percentage,
      isActive: option.enabled,
      expiresAt: expiresAt?.toISOString() ?? null,
    };
  }

  return discounts;
}

export function createEmptyProductForm(): ProductFormState {
  return {
    sku: '',
    nameEn: '',
    nameAr: '',
    descriptionEn: '',
    descriptionAr: '',
    categorySlug: '',
    options: [createPriceOption()],
    images: [],
    existingImages: [],
    notesEn: '',
    notesAr: '',
    featured: false,
    availability: true,
  };
}

export function draftProductCode(categoryCode: string, number: number) {
  if (!categoryCode) return '';
  return `${categoryCode}-${String(number).padStart(4, '0')}`;
}

export async function responseJson(response: Response) {
  const body = (await response.json()) as {
    error?: string;
    products?: Product[];
    product?: Product;
    imageUrls?: string[];
  };
  if (!response.ok) throw new Error(body.error ?? 'Something went wrong.');
  return body;
}
