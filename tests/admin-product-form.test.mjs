import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditProductForm, createEmptyProductForm, createPriceOption, createProductFormData, serializeOptions } from '../components/admin/products/product-form-data.ts';
import { productFormSchema } from '../components/admin/products/product-form-schema.ts';

function validForm() {
  return {
    ...createEmptyProductForm(),
    sku: 'SPC-0001', categorySlug: 'spices',
    nameEn: 'Cumin', nameAr: 'كمون', descriptionEn: 'Ground cumin', descriptionAr: 'كمون مطحون',
    options: [createPriceOption('50g', '1.235')],
    image: new File(['photo'], 'cumin.png', { type: 'image/png' }),
  };
}

test('product images are required for validation and submission', () => {
  const form = validForm();
  form.image = undefined;
  const result = productFormSchema.safeParse(form);
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues.map(({ path, message }) => ({ path, message })), [
    { path: ['image'], message: 'product.imageRequired' },
  ]);
  assert.throws(() => createProductFormData(form, key => key), /imageRequired/);
});

test('canceling a replacement keeps the saved product image', () => {
  const form = validForm();
  assert.equal(productFormSchema.safeParse(form).success, true);
  form.image = undefined;
  form.savedImage = 'https://example.com/cumin.webp';
  assert.equal(productFormSchema.safeParse(form).success, true);
  assert.equal(createProductFormData(form, key => key).getAll('image').length, 0);
  form.savedImage = undefined;
  assert.equal(productFormSchema.safeParse(form).success, false);
});

test('editor schema associates localized errors with the relevant product and option fields', () => {
  const form = validForm();
  form.nameAr = ' ';
  form.categorySlug = 'missing';
  form.options.push({ ...form.options[0], quantity: ' 50g', price: '0.0009', enabled: true, indefinite: false });
  const result = productFormSchema.safeParse(form);
  assert.equal(result.success, false);
  const errors = Object.fromEntries(result.error.issues.map(({ path, message }) => [path.join('.'), message]));
  assert.equal(errors.nameAr, 'common.required');
  assert.equal(errors.categorySlug, 'product.categoryRequired');
  assert.equal(errors['options.1.quantity'], 'product.duplicateOption');
  assert.equal(errors['options.1.price'], 'product.invalidOption');
  assert.equal(errors['options.1.percentage'], 'discount.invalidPercentage');
  assert.equal(errors['options.1.expiry'], 'discount.invalidExpiry');
});

test('editor sends one replacement file and keeps the saved URL out of the payload', () => {
  const form = validForm();
  form.image = new File(['photo'], 'replacement.png', { type: 'image/png' });
  form.savedImage = 'https://example.com/one.webp';
  const formData = createProductFormData(productFormSchema.parse(form), (key) => key);
  assert.equal(Object.hasOwn(JSON.parse(formData.get('product')), 'savedImage'), false);
  assert.equal(formData.get('image').name, 'replacement.png');

  form.image = new File(['photo'], 'unsupported.avif', { type: 'image/avif' });
  const result = productFormSchema.safeParse(form);
  assert.equal(result.success, false);
  assert.deepEqual(result.error.issues.map(({ message }) => message), ['product.imageInvalidType']);
});

test('inactive discounts retain valid settings, invalid inactive drafts are omitted', () => {
  const active = createPriceOption(' 100g ', '1.250', { percentage: 20, isActive: true, expiresAt: null });
  const inactive = createPriceOption('500g', '6', { percentage: 15, isActive: false, expiresAt: null });
  const invalid = { ...inactive, quantity: '1kg', percentage: '1.5' };
  assert.deepEqual(serializeOptions([active, inactive, invalid], key => key).optionDiscounts, {
    '100g': { percentage: 20, isActive: true, expiresAt: null, startsAt: null },
    '500g': { percentage: 15, isActive: false, expiresAt: null, startsAt: null },
  });
});

test('local date inputs preserve the full stored expiry timestamp', () => {
  const expiry = '2099-01-15T12:34:55.999Z';
  const option = createPriceOption('50g', '1', { percentage: 5, isActive: true, expiresAt: expiry });
  assert.equal(option.indefinite, false);
  assert.equal(serializeOptions([option], key => key).optionDiscounts['50g'].expiresAt, expiry);
});

test('enabled invalid discounts and duplicate trimmed options produce localized validation keys', () => {
  const option = createPriceOption('50g', '1.235');
  const serialize = options => serializeOptions(options, key => key);
  assert.throws(() => serialize([option, { ...option, quantity: ' 50g' }]), /duplicateOption/);
  assert.throws(() => serialize([{ ...option, enabled: true }]), /invalidPercentage/);
  assert.throws(() => serialize([{ ...option, enabled: true, percentage: '25', indefinite: false }]), /invalidExpiry/);
  assert.throws(() => serialize([{ ...option, price: '-1' }]), /invalidOption/);
});

test('editing a legacy product preserves names, notes, fils and the replacement multipart key', () => {
  const product = {
    _id: 'one', sku: 'SPC-0001', category: { en: 'Spices', ar: 'بهارات' },
    description: { en: 'Cumin', ar: 'كمون' }, additional_notes: 'legacy',
    featured: false, availability: true, available_options: { '50g': 1235 },
    image: { url: 'https://example.com/one.webp' },
  };
  const form = createEditProductForm(product);
  form.image = new File(['photo'], 'two.png', { type: 'image/png' });
  const data = createProductFormData(form, key => key);
  assert.deepEqual([...data.keys()], ['product', 'image']);
  assert.equal(data.get('image').name, 'two.png');
  assert.deepEqual(JSON.parse(data.get('product')), {
    sku: product.sku, skuChangeConfirmed: false, name: product.description, description: product.description,
    categorySlug: 'spices', featured: false, availability: true, status: true,
    available_options: product.available_options, optionDiscounts: {},
    additional_notes: { en: 'legacy', ar: '' },
  });
});
