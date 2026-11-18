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
  product_image_urls: string[];
  additional_notes?: { en: string; ar: string } | string;
};

export type PriceOption = { id: number; quantity: string; price: string };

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

export function createPriceOption(): PriceOption {
  return { id: optionId++, quantity: '', price: '' };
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

export function nextOptionId() {
  return optionId++;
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
