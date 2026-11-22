import { maxProductImages } from '@/data/product-images';
import { adminCategories } from '@/data/admin-categories';
import type { AdminProduct, SerializedDiscount, SerializedDiscountMap } from '@/data/admin-product';
import { parseOptionPriceInput, validPercentage } from '@/utils/option-pricing';
import type { PriceOption, ProductFormState } from './admin-types';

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

export function createEditProductForm(product: AdminProduct): ProductFormState {
  const category = adminCategories.find((item) => item.name.en === product.category.en && item.name.ar === product.category.ar);
  const notes = typeof product.additional_notes === 'string'
    ? { en: product.additional_notes, ar: '' }
    : product.additional_notes;
  return {
    sku: product.sku,
    nameEn: product.name?.en ?? product.description.en,
    nameAr: product.name?.ar ?? product.description.ar,
    descriptionEn: product.description.en,
    descriptionAr: product.description.ar,
    categorySlug: category?.slug ?? '',
    options: Object.entries(product.available_options).map(([quantity, price]) =>
      createPriceOption(quantity, String(price / 1000), product.optionDiscounts?.[quantity])),
    images: [],
    existingImages: product.product_image_urls,
    notesEn: notes?.en ?? '',
    notesAr: notes?.ar ?? '',
    featured: product.featured,
    availability: product.availability,
  };
}

type FormError = 'invalidOption' | 'duplicateOption' | 'invalidExpiry' | 'invalidPercentage'
  | 'categoryRequired' | 'imageLimit' | 'codeRequired';
type TranslateError = (key: FormError) => string;

export function serializeOptions(options: PriceOption[], t: TranslateError) {
  const availableOptions: Record<string, number> = Object.create(null);
  const optionDiscounts: SerializedDiscountMap = {};
  for (const option of options) {
    const priceMinor = parseOptionPriceInput(option.price);
    const key = option.quantity.trim();
    if (!key || priceMinor === undefined) throw new Error(t('invalidOption'));
    if (Object.hasOwn(availableOptions, key)) throw new Error(t('duplicateOption'));
    availableOptions[key] = priceMinor;
    const percentage = Number(option.percentage);
    const expiry = option.indefinite ? null : new Date(option.expiry);
    if (!validPercentage(percentage)) {
      if (option.enabled) throw new Error(t('invalidPercentage'));
      continue;
    }
    if (expiry && !Number.isFinite(expiry.getTime())) {
      if (option.enabled) throw new Error(t('invalidExpiry'));
      continue;
    }
    optionDiscounts[key] = { percentage, isActive: option.enabled, expiresAt: expiry?.toISOString() ?? null };
  }
  return { availableOptions, optionDiscounts };
}

export function createProductFormData(form: ProductFormState, t: TranslateError) {
  const { availableOptions, optionDiscounts } = serializeOptions(form.options, t);
  if (!form.categorySlug) throw new Error(t('categoryRequired'));
  if (form.existingImages.length + form.images.length > maxProductImages) throw new Error(t('imageLimit'));

  if (!form.sku) throw new Error(t('codeRequired'));
  const submittedProduct = {
    sku: form.sku,
    skuChangeConfirmed: form.skuChangeConfirmed === true,
    name: { en: form.nameEn, ar: form.nameAr },
    description: { en: form.descriptionEn, ar: form.descriptionAr },
    categorySlug: form.categorySlug,
    featured: form.featured,
    availability: form.availability,
    status: true,
    available_options: availableOptions,
    optionDiscounts,
    additional_notes: { en: form.notesEn, ar: form.notesAr },
    existingImages: form.existingImages,
  };
  console.info('Submitting product', {
    ...submittedProduct,
    images: form.images.map(({ name, type, size }) => ({ name, type, size })),
  });

  const data = new FormData();
  data.set('product', JSON.stringify(submittedProduct));
  form.images.forEach((image) => data.append('images', image));
  return data;
}
