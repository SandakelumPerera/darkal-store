import test from 'node:test';
import assert from 'node:assert/strict';
import Category from '../models/Category.ts';
import Product from '../models/Product.ts';
import { saveAdminCategory } from '../lib/admin-category-data.ts';
import { normalizeCategoryCode } from '../utils/category-code.ts';
import { parseMeasurement, serializeMeasurement } from '../utils/product-units.ts';
import { catalogImage } from './helpers/catalog-image-fixture.mjs';

test('category codes normalize before the database unique index', async () => {
  const first = new Category({ name: { en: 'One', ar: 'واحد' }, slug: 'one', code: ' spc ', image: catalogImage('/one.webp') });
  const second = new Category({ name: { en: 'Two', ar: 'اثنان' }, slug: 'two', code: 'ＳＰＣ', image: catalogImage('/two.webp') });
  await first.validate(); await second.validate();
  assert.equal(first.code, second.code);
  assert.equal(normalizeCategoryCode(' spc '), 'SPC');
  assert.ok(Category.schema.indexes().some(([keys, options]) => keys.code === 1 && options.unique));
  assert.throws(() => normalizeCategoryCode('SPC-.*'), /invalidCode/);
  const originalInit = Category.init;
  const originalExists = Category.exists;
  try {
    Category.init = async () => Category;
    Category.exists = async filter => { assert.equal(filter.code, 'SPC'); return { _id: 'existing' }; };
    const data = new FormData();
    data.set('category', JSON.stringify({ name: { en: 'Spices', ar: 'بهارات' }, code: ' spc ', enabled: true }));
    await assert.rejects(saveAdminCategory(data), /duplicateCode/);
  } finally { Category.init = originalInit; Category.exists = originalExists; }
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
