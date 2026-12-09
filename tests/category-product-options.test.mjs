import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import Category from '../models/Category.ts';
import Product from '../models/Product.ts';
import ProductSequence from '../models/ProductSequence.ts';
import DeliveryCity from '../models/DeliveryCity.ts';
import DeliverySettings from '../models/DeliverySettings.ts';
import { deleteAdminCategory, saveAdminCategory } from '../lib/admin-category-data.ts';
import { generateCategoryCode, normalizeCategoryCode } from '../utils/category-code.ts';
import { parseMeasurement, serializeMeasurement } from '../utils/product-units.ts';
import { catalogImage, mockCatalogStorage } from './helpers/catalog-image-fixture.mjs';
import { mockAdminDatabase } from './helpers/admin-user-fixture.mjs';

test('category codes normalize before the database unique index', async () => {
  const first = new Category({ name: { en: 'One', ar: 'واحد' }, slug: 'one', code: ' spc ', image: catalogImage('/one.webp') });
  const second = new Category({ name: { en: 'Two', ar: 'اثنان' }, slug: 'two', code: 'ＳＰＣ', image: catalogImage('/two.webp') });
  await first.validate(); await second.validate();
  assert.equal(first.code, second.code);
  assert.equal(normalizeCategoryCode(' spc '), 'SPC');
  assert.equal(generateCategoryCode('  ! Špices & Herbs '), 'SPI');
  assert.equal(generateCategoryCode('Go'), 'GOX');
  assert.ok(Category.schema.indexes().some(([keys, options]) => keys.code === 1 && options.unique));
  assert.throws(() => normalizeCategoryCode('SPC-.*'), /invalidCode/);
  const originalInit = Category.init;
  const originalExists = Category.exists;
  try {
    Category.init = async () => Category;
    Category.exists = async filter => { assert.equal(filter.code, 'SPI'); return { _id: 'existing' }; };
    const data = new FormData();
    data.set('category', JSON.stringify({ name: { en: 'Spices', ar: 'بهارات' }, enabled: true }));
    await assert.rejects(saveAdminCategory(data), /duplicateCode/);
  } finally { Category.init = originalInit; Category.exists = originalExists; }
});

test('category renaming preserves the code and deletion reports the number of product references', async (t) => {
  const category = Category.hydrate({
    _id: '000000000000000000000101', slug: 'category-spices', code: 'SPI',
    name: { en: 'Spices', ar: 'بهارات' }, image: catalogImage('/spices.webp'), enabled: true,
  });
  t.mock.method(Category, 'findById', async () => category);
  const save = t.mock.method(Category.prototype, 'save', async function () { await this.validate(); return this; });
  const body = { name: { en: 'Ground spices', ar: 'بهارات مطحونة' }, enabled: true };
  const form = new FormData();
  form.set('category', JSON.stringify(body));
  assert.equal((await saveAdminCategory(form, category.id)).code, 'SPI');
  form.set('category', JSON.stringify({ ...body, code: 'GRO' }));
  await assert.rejects(saveAdminCategory(form, category.id), /codeImmutable/);
  let count = 2;
  t.mock.method(Product, 'countDocuments', async (filter) => {
    assert.deepEqual(filter, { categoryId: category._id });
    return count;
  });
  await assert.rejects(deleteAdminCategory(category.id), error => error.message === 'referenced' && error.productCount === 2);
  assert.equal(category.deleted, false);
  assert.equal(save.mock.callCount(), 1);
  count = 0;
  await deleteAdminCategory(category.id);
  assert.equal(category.deleted, true);
  assert.equal(category.enabled, false);
  assert.equal(category.image.url, '/spices.webp');
});

test('corrected category codes and mandatory UploadThing images work with concurrent product creation', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/category_fixture';
  mockAdminDatabase(t);
  const { createAdminProduct } = await import('../lib/admin-product-data.ts');
  const { parseProductForm } = await import('../lib/product-form-parser.ts');
  const { stored } = mockCatalogStorage(t);
  const bytes = await sharp({ create: { width: 32, height: 32, channels: 3, background: 'red' } }).png().toBuffer();
  const file = new File([bytes], 'spices.png', { type: 'image/png' });
  t.mock.method(Category, 'init', async () => Category);
  t.mock.method(Category, 'exists', async filter => filter.code === 'SPI' || Boolean(filter._id));
  t.mock.method(Category.prototype, 'save', async function () { await this.validate(); return this; });
  const name = { en: 'Spices', ar: 'بهارات' };
  const form = new FormData();
  form.set('category', JSON.stringify({ name, enabled: true }));
  await assert.rejects(saveAdminCategory(form), /duplicateCode/);
  form.set('category', JSON.stringify({ name, code: ' spc ', enabled: true }));
  await assert.rejects(saveAdminCategory(form), /imageRequired/);
  form.set('image', file);
  const category = await saveAdminCategory(form);
  assert.equal(category.code, 'SPC');
  assert.ok(stored.has(category.image.url));
  t.mock.method(Category, 'find', () => ({ sort: () => ({ lean: async () => [category.toObject()] }) }));
  t.mock.method(Product, 'init', async () => Product);
  t.mock.method(Product, 'find', () => ({ lean: async () => [] }));
  t.mock.method(Product, 'exists', async () => null);
  t.mock.method(ProductSequence, 'updateOne', async () => null);
  let sequence = 0;
  t.mock.method(ProductSequence, 'findOneAndUpdate', async (_filter, update) => ({ value: sequence += update.$inc.value }));
  const product = new FormData();
  product.set('product', JSON.stringify({
    name, description: name, categorySlug: category.slug, available_options: { '50g': 1250 },
  }));
  product.set('image', file);
  t.mock.method(Product.prototype, 'save', async function () { await this.validate(); return this; });
  const results = await Promise.all([createAdminProduct(parseProductForm(product)), createAdminProduct(parseProductForm(product))]);
  assert.deepEqual(results.map(({ product }) => product.sku).sort(), ['SPC-0001', 'SPC-0002']);
});

test('delivery cities use MongoDB IDs and authoritative integer fees through edit and removal', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/category_fixture';
  mockAdminDatabase(t);
  const { createDeliveryCity, updateDeliveryCity, deleteDeliveryCity } = await import('../lib/admin-delivery-data.ts');
  const { resolveDelivery } = await import('../lib/delivery-service.ts');
  const { getPublicDeliveryConfig } = await import('../lib/delivery-config.ts');
  let city;
  t.mock.method(DeliveryCity, 'init', async () => DeliveryCity);
  t.mock.method(DeliveryCity.prototype, 'save', async function () { await this.validate(); city = this; return this; });
  t.mock.method(DeliveryCity, 'findById', async id => city?.id === id ? city : null);
  t.mock.method(DeliveryCity, 'findOne', async ({ _id, isActive }) => city?.id === _id && city.isActive === isActive ? city : null);
  t.mock.method(DeliveryCity, 'find', ({ isActive }) => ({
    select: () => ({ sort: async () => city?.isActive === isActive ? [city] : [] }),
  }));
  t.mock.method(DeliverySettings, 'findById', async () => null);
  const input = { name: { en: 'Amman', ar: 'عمّان' }, feeFils: 2501 };
  for (const feeFils of [-1, 2.5, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(createDeliveryCity({ ...input, feeFils }), /amountInvalid/);
    await assert.rejects(new DeliveryCity({ ...input, feeFils }).validate());
  }
  const created = await createDeliveryCity(input);
  assert.match(created._id, /^[a-f0-9]{24}$/);
  assert.deepEqual(Object.keys(created).sort(), ['_id', 'feeFils', 'name']);
  assert.equal((await getPublicDeliveryConfig()).cities[0].identifier, created._id);
  const selection = { method: 'DELIVERY', cityIdentifier: created._id };
  const quoted = await resolveDelivery(selection, 1000);
  assert.equal(quoted.city.identifier, created._id);
  assert.equal(quoted.feeFils, 2501);
  await assert.rejects(resolveDelivery({ ...selection, feeFils: 0 }, 1000));
  const edited = await updateDeliveryCity(created._id, { ...input, feeFils: 0 });
  assert.equal(edited._id, created._id);
  assert.equal((await resolveDelivery(selection, 1000)).feeFils, 0);
  await deleteDeliveryCity(created._id);
  assert.equal(city.isActive, false);
  assert.deepEqual((await getPublicDeliveryConfig()).cities, []);
  await assert.rejects(resolveDelivery(selection, 1000), /cityUnavailable/);
  assert.equal(quoted.feeFils, 2501);
});

test('legacy measurements preserve whitespace, custom units and malformed values', () => {
  for (const value of ['250g', '  250   g ', '1.25 KG', '٠.٥ L', '2 bags', 'family pack', '0 kg', '']) {
    const parsed = parseMeasurement(value);
    assert.equal(serializeMeasurement(parsed.amount, parsed.unit, parsed.original), value);
  }
  assert.deepEqual(parseMeasurement('1.25 KG'), { amount: '1.25', unit: 'kg', original: '1.25 KG' });
  assert.equal(parseMeasurement('family pack').amount, '');
});

test('new and edited measurements serialize consistently without changing untouched keys', async () => {
  assert.equal(serializeMeasurement('250', 'g'), '250 g');
  assert.equal(serializeMeasurement('٠.٥', 'L'), '0.5 L');
  assert.equal(serializeMeasurement('2.5', 'kg', '1kg'), '2.5 kg');
  assert.equal(serializeMeasurement('1', 'kg', '1kg'), '1kg');
  for (const amount of ['-1', '0', 'NaN', '1e3', '']) assert.throws(() => serializeMeasurement(amount, 'g'));
  const key = serializeMeasurement('0.5', 'L');
  const product = new Product({ sku: 'OIL-0001', name: { en: 'Oil', ar: 'زيت' }, description: { en: 'Oil', ar: 'زيت' },
    category: { en: 'Oils', ar: 'زيوت' }, image: catalogImage('/oil.webp'), available_options: { [key]: 1250, '250g': 500 },
    optionDiscounts: { [key]: { percentage: 10, isActive: true, expiresAt: null } } });
  await product.validate();
  assert.equal(product.available_options.get(key), 1250);
  assert.equal(product.optionDiscounts.get(key).percentage, 10);
  assert.deepEqual(product.toJSON().available_options, { '0.5 L': 1250, '250g': 500 });
  product.set('available_options', { [key]: -1 });
  await assert.rejects(product.validate(), /valid option/);
});
