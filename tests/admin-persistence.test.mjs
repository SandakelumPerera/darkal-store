import assert from 'node:assert/strict';
import test from 'node:test';
import Product from '../models/Product.ts';
import { createAdminProduct, updateAdminProduct } from '../lib/admin-product-data.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';

const name = { en: 'Cumin', ar: 'كمون' };
const sku = 'SPC-0001';
function submission(changes = {}) {
  const data = new FormData();
  data.set('product', JSON.stringify({
    categorySlug: 'spices', name, description: name, sku, available_options: { small: 1250 },
    existingImages: ['https://example.com/cumin.webp'], ...changes,
  }));
  return parseProductForm(data);
}

function validateWithoutWriting(t) {
  t.mock.method(Product.prototype, 'save', async function () {
    await this.validate();
    return this;
  });
}

test('creating with a duplicate SKU retains the next available category code', async t => {
  validateWithoutWriting(t);
  t.mock.method(Product, 'exists', async query => query.sku === sku);
  t.mock.method(Product, 'find', () => ({ lean: async () => [{ sku }, { sku: 'SPC0010' }] }));
  const saved = await createAdminProduct(submission());
  assert.equal(saved.product.sku, 'SPC-0011');
  assert.deepEqual(saved.product.available_options, { small: 1250 });
  assert.deepEqual(saved.imageUrls, ['https://example.com/cumin.webp']);
});

test('editing legacy payloads prunes only removed options and honours an explicit empty discount map', async t => {
  validateWithoutWriting(t);
  t.mock.method(Product, 'exists', async () => false);
  const discount = { isActive: true, percentage: 15, expiresAt: null };
  const record = Product.hydrate({
    _id: '000000000000000000000001',
    ...submission().values, sku, available_options: { small: 1250, large: 3000 },
    product_image_urls: ['https://example.com/cumin.webp'],
    optionDiscounts: { small: discount, large: discount },
  });
  const retained = await updateAdminProduct(record, submission());
  assert.deepEqual(retained.product.optionDiscounts, { small: discount });
  await assert.rejects(updateAdminProduct(record, submission({ sku: 'SPC-0002' })), /Confirm the warning/);
  const cleared = await updateAdminProduct(record, submission({ optionDiscounts: {} }));
  assert.deepEqual(cleared.product.optionDiscounts, {});
});
