import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditProductForm, createEmptyProductForm, createPriceOption, createProductFormData, serializeOptions } from '../components/admin/products/product-form-data.ts';
import { productFormSchema } from '../components/admin/products/product-form-schema.ts';
import { bundleOfferSchema } from '../lib/bundle-offer-validation.ts';
import { orderNotesSchema } from '../lib/order-validation.ts';
import { newOrderSnapshotSchema, orderSnapshotSchema } from '../lib/order-snapshot-validation.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import Product from '../models/Product.ts';
import BundleOffer from '../models/BundleOffer.ts';
import Order from '../models/Order.ts';
import { catalogImage } from './helpers/catalog-image-fixture.mjs';

function validForm() {
  return {
    ...createEmptyProductForm(),
    sku: 'SPC-0001', categorySlug: 'spices',
    nameEn: 'Cumin', nameAr: 'كمون', descriptionEn: 'Ground cumin', descriptionAr: 'كمون مطحون',
    options: [createPriceOption('50g', '1.235')],
    image: new File(['photo'], 'cumin.png', { type: 'image/png' }),
  };
}

test('bilingual product descriptions and notes have matching editor, API and model limits', () => {
  for (const [field, payloadField, limit, error] of [
    ['description', 'description', 500, 'product.descriptionTooLong'],
    ['notes', 'additional_notes', 1000, 'product.notesTooLong'],
  ]) {
    for (const [suffix, locale, character] of [['En', 'en', 'x'], ['Ar', 'ar', 'س']]) {
      const name = field + suffix;
      const form = { ...validForm(), [name]: character.repeat(limit) };
      const data = createProductFormData(productFormSchema.parse(form), key => key);
      const parsed = parseProductForm(data);
      const image = catalogImage('/spice.webp');
      const product = new Product({ ...parsed.values, sku: form.sku, category: parsed.values.name, image });
      assert.equal(product.validateSync(), undefined);
      assert.equal(product.get(`${payloadField}.${locale}`).length, limit);

      const overLimit = form[name] + character;
      const result = productFormSchema.safeParse({ ...form, [name]: overLimit });
      assert.equal(result.success, false);
      assert.ok(result.error.issues.some(issue => issue.path[0] === name && issue.message === error));
      const raw = JSON.parse(data.get('product'));
      raw[payloadField][locale] = overLimit;
      data.set('product', JSON.stringify(raw));
      assert.throws(() => parseProductForm(data));
      product.set(`${payloadField}.${locale}`, overLimit);
      assert.ok(product.validateSync().errors[`${payloadField}.${locale}`]);
    }
  }
});

test('bundle descriptions are independently bounded at 500 characters in both languages', () => {
  const values = {
    title: { en: 'Spices', ar: 'بهارات' },
    description: { en: 'x'.repeat(500), ar: 'س'.repeat(500) },
    items: [{ productId: '000000000000000000000001', optionKey: '50g', quantity: 2 }],
    discountFils: 100, isActive: true,
  };
  assert.equal(bundleOfferSchema.safeParse(values).success, true);
  const model = new BundleOffer({ ...values, code: 'OFF-0001', image: catalogImage('/bundle.webp') });
  assert.equal(model.validateSync(), undefined);
  for (const locale of ['en', 'ar']) {
    const overLimit = values.description[locale] + 'x';
    const result = bundleOfferSchema.safeParse({ ...values, description: { ...values.description, [locale]: overLimit } });
    assert.equal(result.success, false);
    assert.equal(result.error.issues[0].message, 'descriptionTooLong');
    model.set(`description.${locale}`, overLimit);
    assert.ok(model.validateSync().errors[`description.${locale}`]);
  }
});

test('new order notes cap at 1,000 while saved snapshots with longer notes remain readable', async () => {
  assert.equal(orderNotesSchema.safeParse('س'.repeat(1000)).success, true);
  assert.equal(orderNotesSchema.safeParse('س'.repeat(1001)).success, false);
  const name = { en: 'Store', ar: 'المتجر' };
  const item = { productId: '000000000000000000000001', optionKey: '50g', quantity: 1, originalUnitPriceFils: 1000 };
  const persisted = {
    reference: 'CS-20261210-0123456789AB',
    guestSessionHash: 'test', idempotencyKeyHash: 'test', requestHash: 'test',
    currency: 'JOD', paymentMethod: 'COD',
    orderStatus: 'PENDING', fulfillmentStatus: 'UNFULFILLED', paymentStatus: 'UNPAID',
    statusHistory: [{ orderStatus: 'PENDING', fulfillmentStatus: 'UNFULFILLED', paymentStatus: 'UNPAID', at: new Date(), actor: 'SYSTEM' }],
    snapshot: {
      customer: { firstName: 'Ahmad', lastName: 'Ali', email: 'customer@example.com', mobile: '0791234567' },
      notes: 'س'.repeat(1500),
      quotation: {
        items: [{ ...item, type: 'product', effectiveUnitPriceFils: 1000, lineTotalFils: 1000, discount: null, options: [item] }],
        merchandiseSubtotalFils: 1000, discountAmountFils: 0, finalMerchandiseTotalFils: 1000,
        appliedDiscountCode: null, pendingDiscountCode: null, originalMerchandiseTotalFils: null, merchandiseSavingsFils: null,
        fulfillment: { method: 'PICKUP', city: null, deliveryFeeFils: 0, freeDeliveryEligible: false, pickupLocation: { name, address: name } },
        finalPayableTotalFils: 1000, currency: 'JOD',
      },
    },
  };
  assert.equal(orderSnapshotSchema.parse(persisted.snapshot).notes.length, 1500);
  assert.equal(newOrderSnapshotSchema.safeParse({ ...persisted.snapshot, notes: 'س'.repeat(1000) }).success, true);
  assert.equal(newOrderSnapshotSchema.safeParse(persisted.snapshot).success, false);
  await assert.rejects(new Order(persisted).validate(), /snapshot/);
  const existing = Order.hydrate(persisted);
  existing.paymentStatus = 'PAID';
  await existing.validate();
});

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
  form.categorySlug = '';
  form.options.push({ ...form.options[0], price: '0.0009', enabled: true, indefinite: false });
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
  const invalid = { ...createPriceOption('1kg', '6'), percentage: '1.5' };
  assert.deepEqual(serializeOptions([active, inactive, invalid], key => key).optionDiscounts, {
    ' 100g ': { percentage: 20, isActive: true, expiresAt: null, startsAt: null },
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
  const option = createPriceOption('50 g', '1.235');
  const serialize = options => serializeOptions(options, key => key);
  assert.throws(() => serialize([option, { ...option, quantity: ' 50' }]), /duplicateOption/);
  assert.throws(() => serialize([{ ...option, enabled: true }]), /invalidPercentage/);
  assert.throws(() => serialize([{ ...option, enabled: true, percentage: '25', indefinite: false }]), /invalidExpiry/);
  assert.throws(() => serialize([{ ...option, price: '-1' }]), /invalidOption/);
});

test('editing a legacy product preserves names, notes, fils and the replacement multipart key', () => {
  const product = {
    _id: 'one', sku: 'SPC-0001', categorySlug: 'spices', category: { en: 'Spices', ar: 'بهارات' },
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
