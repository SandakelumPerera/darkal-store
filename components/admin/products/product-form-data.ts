import { scheduleError } from '@/utils/schedule';
import { parseLocalDateInput, toLocalDateInput } from '@/utils/local-date-input';
import { parseLocalizedNumber } from '@/utils/digits';
import { parseMeasurement, serializeMeasurement } from '@/utils/product-units';
import type { AdminProduct, SerializedDiscount, SerializedDiscountMap } from '@/data/admin-product';
import { parseOptionPriceInput, validPercentage } from '@/utils/option-pricing';
import type { PriceOption, ProductFormState } from './product-form-schema';

export function createPriceOption(quantity = '', price = '', discount?: SerializedDiscount): PriceOption {
  const parsedDate = discount?.expiresAt ? new Date(discount.expiresAt) : null;
  const date = parsedDate && Number.isFinite(parsedDate.getTime()) ? parsedDate : null;
  return {
    quantity: parseMeasurement(quantity).amount,
    unit: quantity ? parseMeasurement(quantity).unit : 'g',
    originalQuantity: quantity || undefined,
    price,
    enabled: discount?.isActive === true,
    percentage: discount ? String(discount.percentage) : '',
    indefinite: !date,
    expiry: date ? toLocalDateInput(date) : '',
    startsAt: discount?.startsAt && Date.parse(discount.startsAt) > Date.now() ? toLocalDateInput(new Date(discount.startsAt)) : '',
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
    notesEn: '',
    notesAr: '',
    featured: false,
    availability: true,
  };
}

export function createEditProductForm(product: AdminProduct): ProductFormState {

  const notes = typeof product.additional_notes === 'string'
    ? { en: product.additional_notes, ar: '' }
    : product.additional_notes;
  return {
    sku: product.sku,
    nameEn: product.name?.en ?? product.description.en,
    nameAr: product.name?.ar ?? product.description.ar,
    descriptionEn: product.description.en,
    descriptionAr: product.description.ar,
    categorySlug: product.categorySlug ?? '',
    options: Object.entries(product.available_options).map(([quantity, price]) =>
      createPriceOption(quantity, String(price / 1000), product.optionDiscounts?.[quantity])),
    savedImage: product.image?.url,
    notesEn: notes?.en ?? '',
    notesAr: notes?.ar ?? '',
    featured: product.featured,
    availability: product.availability,
  };
}

type FormError = 'invalidOption' | 'duplicateOption' | 'invalidExpiry' | 'invalidPercentage'
  | 'categoryRequired' | 'imageRequired' | 'codeRequired';
type TranslateError = (key: FormError) => string;

export function serializeOptions(options: PriceOption[], t: TranslateError) {
  const availableOptions: Record<string, number> = Object.create(null);
  const optionDiscounts: SerializedDiscountMap = {};
  for (const option of options) {
    const priceMinor = parseOptionPriceInput(option.price);
    let key: string;
    try { key = serializeMeasurement(option.quantity, option.unit ?? '', option.originalQuantity); }
    catch { throw new Error(t('invalidOption')); }
    if (!key || priceMinor === undefined) throw new Error(t('invalidOption'));
    if (Object.hasOwn(availableOptions, key)) throw new Error(t('duplicateOption'));
    availableOptions[key] = priceMinor;
    const percentage = parseLocalizedNumber(option.percentage);
    const expiry = option.indefinite ? null : parseLocalDateInput(option.expiry);
    if (!validPercentage(percentage)) {
      if (option.enabled) throw new Error(t('invalidPercentage'));
      continue;
    }
    if (expiry === undefined) {
      if (option.enabled) throw new Error(t('invalidExpiry'));
      continue;
    }
    if (!option.enabled) {
      optionDiscounts[key] = { percentage, isActive: false, expiresAt: expiry?.toISOString() ?? null };
      if (option.startsAt !== undefined) {
        const startsAt = option.startsAt ? parseLocalDateInput(option.startsAt) : null;
        if (startsAt !== undefined) optionDiscounts[key].startsAt = startsAt?.toISOString() ?? null;
      }
      continue;
    }
    optionDiscounts[key] = { percentage, isActive: true, expiresAt: expiry?.toISOString() ?? null };
    const startsAt = option.startsAt ? parseLocalDateInput(option.startsAt) : null;
    if (startsAt === undefined) throw new Error(t('invalidExpiry'));
    if (scheduleError(startsAt, expiry)) throw new Error(t('invalidExpiry'));
    if (option.startsAt !== undefined) optionDiscounts[key].startsAt = startsAt?.toISOString() ?? null;
  }
  return { availableOptions, optionDiscounts };
}

export function createProductFormData(form: ProductFormState, t: TranslateError) {
  const { availableOptions, optionDiscounts } = serializeOptions(form.options, t);
  if (!form.categorySlug) throw new Error(t('categoryRequired'));
  if (!form.image && !form.savedImage) throw new Error(t('imageRequired'));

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
  };
  const data = new FormData();
  data.set('product', JSON.stringify(submittedProduct));
  if (form.image) data.set('image', form.image);
  return data;
}
