import assert from 'node:assert/strict';
import test from 'node:test';
import { createEditProductForm, createPriceOption, createProductFormData, serializeOptions } from '../components/admin/products/product-form-data.ts';

test('inactive discounts retain valid settings, invalid inactive drafts are omitted', () => {
  const active = createPriceOption(' 100g ', '1.250', { percentage: 20, isActive: true, expiresAt: null });
  const inactive = createPriceOption('500g', '6', { percentage: 15, isActive: false, expiresAt: null });
  const invalid = { ...inactive, quantity: '1kg', percentage: '1.5' };
  assert.deepEqual(serializeOptions([active, inactive, invalid], key => key).optionDiscounts, {
    '100g': { percentage: 20, isActive: true, expiresAt: null },
    '500g': { percentage: 15, isActive: false, expiresAt: null },
  });
});

test('local date inputs round-trip UTC expiry to the displayed minute', () => {
  const expiry = '2026-01-15T12:34:55.999Z';
  const option = createPriceOption('50g', '1', { percentage: 5, isActive: true, expiresAt: expiry });
  assert.equal(option.indefinite, false);
  assert.equal(serializeOptions([option], key => key).optionDiscounts['50g'].expiresAt, '2026-01-15T12:34:00.000Z');
});

test('enabled invalid discounts and duplicate trimmed options produce localized validation keys', () => {
  const option = createPriceOption('50g', '1.235');
  const serialize = options => serializeOptions(options, key => key);
  assert.throws(() => serialize([option, { ...option, quantity: ' 50g' }]), /duplicateOption/);
  assert.throws(() => serialize([{ ...option, enabled: true }]), /invalidPercentage/);
  assert.throws(() => serialize([{ ...option, enabled: true, percentage: '25', indefinite: false }]), /invalidExpiry/);
  assert.throws(() => serialize([{ ...option, price: '-1' }]), /invalidOption/);
});

test('editing a legacy product preserves names, notes, fils, image order and multipart keys', () => {
  const product = {
    _id: 'one', sku: 'SPC-0001', category: { en: 'Spices', ar: 'بهارات' },
    description: { en: 'Cumin', ar: 'كمون' }, additional_notes: 'legacy',
    featured: false, availability: true, available_options: { '50g': 1235 },
    product_image_urls: ['https://example.com/one.webp'],
  };
  const form = createEditProductForm(product);
  form.images.push(new File(['photo'], 'two.png', { type: 'image/png' }));
  const data = createProductFormData(form, key => key);
  assert.deepEqual([...data.keys()], ['product', 'images']);
  assert.equal(data.get('images').name, 'two.png');
  assert.deepEqual(JSON.parse(data.get('product')), {
    sku: product.sku, skuChangeConfirmed: false, name: product.description, description: product.description,
    categorySlug: 'spices', featured: false, availability: true, status: true,
    available_options: product.available_options, optionDiscounts: {},
    additional_notes: { en: 'legacy', ar: '' }, existingImages: product.product_image_urls,
  });
});
