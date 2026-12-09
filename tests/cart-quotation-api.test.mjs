import assert from 'node:assert/strict';
import { catalogImage } from './helpers/catalog-image-fixture.mjs';
import test from 'node:test';
import mongoose from 'mongoose';
import Product from '../models/Product.ts';
import BundleOffer from '../models/BundleOffer.ts';
import DiscountCode from '../models/DiscountCode.ts';

const id = (n) => String(n).padStart(24, '0');
const product = { type: 'product', productId: id(1), optionKey: 'small', quantity: 2 };
const bundle = { type: 'bundle', offerId: id(2), quantity: 1 };

test('public quotation API validates before DB, batches live reads, projects fields and recalculates stale carts', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/cart_test';
  const { POST } = await import('../app/api/cart/quote/route.ts');
  const connect = t.mock.method(mongoose, 'connect', async () => mongoose);
  const records = new Map([[id(1), {
    _id: id(1), availability: true, status: true, available_options: { small: 1000 },
    optionDiscounts: { small: { percentage: 25, isActive: true } }, sku: 'SECRET-SKU',
    name: { en: 'Pepper', ar: 'فلفل' }, images: [catalogImage('/pepper.jpg')],
    category: { en: 'Spices', ar: 'توابل' },
  }]]);
  const offers = new Map([[id(2), {
    _id: id(2), items: [{ productId: id(1), optionKey: 'small', quantity: 2 }],
    discountFils: 500, isActive: true, expiresAt: null,
    title: { en: 'Spice box', ar: 'باقة توابل' }, image: catalogImage('/bundle.jpg'),
  }]]);
  let code = { code: 'SAVE', type: 'fixed', value: 100, minimumSubtotalFils: 0,
    isActive: true, expiresAt: new Date('2099-01-01') };
  const queries = [];
  function find(model, source, expectedProjection) {
    return t.mock.method(model, 'find', (filter) => ({
      select: async (projection) => {
        assert.equal(projection, expectedProjection);
        assert.equal(new Set(filter._id.$in).size, filter._id.$in.length);
        queries.push({ model: model.modelName, ids: filter._id.$in });
        return filter._id.$in.flatMap((key) => source.has(key) ? [model.hydrate(source.get(key))] : []);
      },
    }));
  }
  const products = find(Product, records, 'availability status available_options optionDiscounts name image images category');
  find(BundleOffer, offers, 'items discountFils isActive startsAt expiresAt title image');
  t.mock.method(DiscountCode, 'findOne', (filter) => ({
    select: async (projection) => {
      assert.equal(filter.code, 'SAVE');
      assert.equal(projection, 'code type value minimumSubtotalFils isActive startsAt expiresAt');
      return code ? DiscountCode.hydrate(code) : null;
    },
  }));
  async function send(payload, raw = false) {
    const response = await POST(new Request('http://localhost/api/cart/quote', {
      method: 'POST', body: raw ? payload : JSON.stringify(payload),
    }));
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return { status: response.status, body: await response.json() };
  }

  assert.equal((await send({ items: [{ ...product, price: 1 }] })).status, 400);
  assert.equal((await send('{', true)).status, 400);
  assert.equal((await send('x'.repeat(32769), true)).status, 413);
  assert.equal(connect.mock.callCount(), 0);
  const result = await send({ items: [product, bundle], discountCode: ' save ' });
  assert.equal(result.status, 200);
  assert.equal(result.body.quotation.merchandiseSubtotalFils, 3000);
  assert.equal(result.body.quotation.finalMerchandiseTotalFils, 2900);
  assert.deepEqual(result.body.quotation.items[0].presentation, {
    name: { en: 'Pepper', ar: 'فلفل' }, image: '/pepper.jpg',
    category: { en: 'Spices', ar: 'توابل' },
  });
  assert.equal(result.body.quotation.items[1].presentation.name.ar, 'باقة توابل');
  assert.equal(result.body.quotation.items[1].presentation.category.ar, 'توابل');
  assert.equal(result.body.quotation.items[1].options[0].name.en, 'Pepper');
  assert.equal(JSON.stringify(result.body).includes('SECRET'), false);
  assert.equal(JSON.stringify(result.body).includes('sha256'), false);
  assert.deepEqual(queries, [{ model: 'BundleOffer', ids: [id(2)] }, { model: 'Product', ids: [id(1)] }]);

  code.minimumSubtotalFils = 3300;
  const pending = await send({ items: [product, bundle], discountCode: 'SAVE' });
  assert.equal(pending.status, 200);
  assert.deepEqual(pending.body.quotation.pendingDiscountCode, {
    code: 'SAVE', type: 'fixed', value: 100, minimumSubtotalFils: 3300, remainingSubtotalFils: 300,
  });
  assert.equal(pending.body.quotation.appliedDiscountCode, null);
  assert.equal(pending.body.quotation.discountAmountFils, 0);
  assert.equal(pending.body.quotation.finalMerchandiseTotalFils, 3000);

  // Subsequent quotes must read live prices; a previous quote is never a lock.
  records.get(id(1)).available_options.small = 2000;
  const rechecked = await send({ items: [product, bundle], discountCode: 'SAVE' });
  assert.equal(rechecked.status, 200);
  assert.equal(rechecked.body.quotation.pendingDiscountCode, null);
  assert.equal(rechecked.body.quotation.appliedDiscountCode.code, 'SAVE');
  assert.equal(rechecked.body.quotation.discountAmountFils, 100);
  assert.equal((await send({ items: [product] })).body.quotation.finalMerchandiseTotalFils, 3000);
  assert.equal(products.mock.callCount(), 4);
  delete records.get(id(1)).available_options.small;
  const stale = await send({ items: [product] });
  assert.equal(stale.status, 422);
  assert.deepEqual(stale.body.issues[0].path, ['items', 0]);
  assert.equal(stale.body.code, 'optionInvalid');
  records.get(id(1)).available_options.small = 2000;
  code = null;
  assert.equal((await send({ items: [product], discountCode: 'SAVE' })).body.code, 'codeNotFound');
  records.delete(id(1));
  assert.equal((await send({ items: [bundle] })).body.code, 'productMissing');
  products.mock.mockImplementation(() => { throw new Error('database credentials must not leak'); });
  const failed = await send({ items: [product] });
  assert.equal(failed.status, 500);
  assert.deepEqual(failed.body, { code: 'requestFailed', error: 'Cart quotation failed.' });
});
