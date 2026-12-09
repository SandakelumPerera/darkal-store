import assert from 'node:assert/strict';
import { catalogImage, mockCatalogStorage } from './helpers/catalog-image-fixture.mjs';
import test from 'node:test';
import sharp from 'sharp';
import Category from '../models/Category.ts';
import Product from '../models/Product.ts';
import ProductSequence from '../models/ProductSequence.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import { mockAdminDatabase } from './helpers/admin-user-fixture.mjs';

process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/product_fixture';
const { createAdminProduct, updateAdminProduct } = await import('../lib/admin-product-data.ts');

const name = { en: 'Cumin', ar: 'كمون' };
const sku = 'SPC-0001';
function submission(changes = {}, image) {
  const data = new FormData();
  data.set('product', JSON.stringify({
    categorySlug: 'spices', name, description: name, sku, available_options: { small: 1250 },
    ...changes,
  }));
  if (image) data.set('image', image);
  return parseProductForm(data);
}

function validateWithoutWriting(t) {
  mockAdminDatabase(t);
  t.mock.method(Category, 'exists', async () => ({ _id: '000000000000000000000101' }));
  t.mock.method(Category, 'find', () => ({ sort: () => ({ lean: async () => [
    { _id: '000000000000000000000101', slug: 'spices', code: 'SPC', name, enabled: true, sortOrder: 0 },
  ] }) }));
  t.mock.method(Product.prototype, 'save', async function () {
    await this.validate();
    return this;
  });
}

test('creating with a duplicate SKU retains the next available category code', async t => {
  validateWithoutWriting(t);
  const { stored } = mockCatalogStorage(t);
  t.mock.method(Product, 'init', async () => Product);
  t.mock.method(ProductSequence, 'updateOne', async (_filter, { $max }) => assert.equal($max.value, 10));
  t.mock.method(ProductSequence, 'findOneAndUpdate', async () => ({ value: 11 }));
  t.mock.method(Product, 'exists', async query => query.sku === sku);
  t.mock.method(Product, 'find', () => ({ lean: async () => [{ sku }, { sku: 'SPC0010' }] }));
  const bytes = await sharp({ create: { width: 32, height: 32, channels: 3, background: 'red' } }).png().toBuffer();
  const saved = await createAdminProduct(submission({}, new File([bytes], 'spice.png', { type: 'image/png' })));
  assert.equal(saved.product.sku, 'SPC-0011');
  assert.deepEqual(saved.product.available_options, { small: 1250 });
  assert.ok(stored.has(saved.product.image.url));
});

test('editing legacy payloads prunes only removed options and honours an explicit empty discount map', async t => {
  validateWithoutWriting(t);
  t.mock.method(Product, 'exists', async () => false);
  const discount = { isActive: true, percentage: 15, expiresAt: null };
  const record = Product.hydrate({
    _id: '000000000000000000000001',
    ...submission().values, sku, available_options: { small: 1250, large: 3000 },
    images: [catalogImage('https://example.com/cumin.webp')],
    optionDiscounts: { small: discount, large: discount },
  });
  const retained = await updateAdminProduct(record, submission());
  assert.equal(retained.product.image.url, 'https://example.com/cumin.webp');
  assert.equal(record.images, undefined);
  assert.deepEqual(retained.product.optionDiscounts, { small: discount });
  await assert.rejects(updateAdminProduct(record, submission({ sku: 'SPC-0002' })), /Confirm the warning/);
  const cleared = await updateAdminProduct(record, submission({ optionDiscounts: {} }));
  assert.deepEqual(cleared.product.optionDiscounts, {});
});
