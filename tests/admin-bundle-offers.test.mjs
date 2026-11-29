import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { NextRequest } from 'next/server.js';
import Product from '../models/Product.ts';
import BundleOffer from '../models/BundleOffer.ts';
import { OfferCounter, allocateOfferCode } from '../lib/offer-code.ts';
import { ADMIN_COOKIE, adminSessionToken } from '../lib/admin-auth.ts';
import { adminIdentity, adminUserFixture } from './helpers/admin-user-fixture.mjs';
import { calculateBundlePrice } from '../utils/bundle-pricing.ts';
import { bundleOfferStatus } from '../data/bundle-offer.ts';
import { getBundleOfferImage } from '../lib/admin-bundle-offer-data.ts';
import { bundleOfferSchema, offerImageSchema } from '../lib/bundle-offer-validation.ts';
import { makeOfferFormSchema, offerDefaults } from '../components/admin/offers/offer-form-schema.ts';

const id = (n) => String(n).padStart(24, '0');
const products = new Map([
  [id(1), { name: { en: 'Cumin', ar: 'كمون' }, availability: true, status: true, available_options: { small: 3175, large: 4500 },
    optionDiscounts: { small: { percentage: 99, isActive: true } } }],
  [id(2), { name: { en: 'Pepper', ar: 'فلفل' }, availability: true, status: true, available_options: { pack: 1200 } }],
]);
const items = [{ productId: id(1), optionKey: 'small', quantity: 2 }, { productId: id(2), optionKey: 'pack', quantity: 1 }];
const title = { en: 'Spice box', ar: 'صندوق التوابل' };
const values = { title, description: title, items, discountFils: 550, expiresAt: null, isActive: true };
const png = async (color) => new File([await sharp({
  create: { width: 8, height: 8, channels: 3, background: color },
}).png().toBuffer()], 'offer.png', { type: 'image/png' });

test('bundle availability distinguishes inactive, expired and unavailable offers', () => {
  const expiresAt = '2026-05-01T12:00:00Z';
  const deadline = Date.parse(expiresAt);
  const offer = { isActive: true, expiresAt, pricing: { regularFils: 500, finalFils: 200 } };
  assert.equal(bundleOfferStatus(offer, deadline - 1), 'active');
  assert.equal(bundleOfferStatus(offer, deadline), 'expired');
  assert.equal(bundleOfferStatus({ ...offer, isActive: false }, deadline - 1), 'inactive');
  assert.equal(bundleOfferStatus({ ...offer, expiresAt: null, pricing: { issue: 'optionInvalid' } }, deadline), 'unavailable');
});

test('image reads explicitly project bytes while ordinary offer queries exclude them', async (t) => {
  const bytes = Buffer.from([1, 2, 3]);
  const find = t.mock.method(BundleOffer.collection, 'findOne', async (_filter, options) => {
    return { code: 'OFF-0001', ...(options.projection?.imageBytes === 1 && { imageBytes: bytes }) };
  });
  assert.equal((await BundleOffer.findOne({ code: 'OFF-0001' })).imageBytes, undefined);
  assert.deepEqual([...await getBundleOfferImage('OFF-0001')], [...bytes]);
  assert.equal(find.mock.calls[0].arguments[1].projection.imageBytes, 0);
  assert.equal(find.mock.calls[1].arguments[1].projection.imageBytes, 1);
});

test('bundle prices use original selected options and report unavailable, removed, or invalid selections', () => {
  const catalog = new Map(structuredClone(products));
  assert.deepEqual(calculateBundlePrice(items, 550, catalog), { regularFils: 7550, finalFils: 7000 });
  catalog.get(id(1)).available_options.small = 2000;
  assert.deepEqual(calculateBundlePrice(items, 550, catalog), { regularFils: 5200, finalFils: 4650 });
  assert.deepEqual(calculateBundlePrice(items, 5200, catalog), { issue: 'discountTooLarge', regularFils: 5200 });
  assert.equal(calculateBundlePrice([{ ...items[0], quantity: 1 }], 0, catalog).issue, 'unitsRequired');
  assert.equal(calculateBundlePrice([{ ...items[0], quantity: 1.5 }], 0, catalog).issue, 'quantityInvalid');
  assert.deepEqual(calculateBundlePrice([items[0]], 0, catalog), { regularFils: 4000, finalFils: 4000 });
  catalog.get(id(1)).availability = false;
  assert.equal(calculateBundlePrice(items, 550, catalog).issue, 'productUnavailable');
  catalog.get(id(1)).availability = true;
  catalog.get(id(1)).status = false;
  assert.equal(calculateBundlePrice(items, 550, catalog).issue, 'productUnavailable');
  catalog.get(id(1)).status = true;
  delete catalog.get(id(1)).available_options.small;
  assert.equal(calculateBundlePrice(items, 550, catalog).issue, 'optionInvalid');
  catalog.delete(id(1));
  assert.equal(calculateBundlePrice(items, 550, catalog).issue, 'productMissing');
  assert.equal(calculateBundlePrice([{ ...items[0], quantity: Number.MAX_SAFE_INTEGER }], 0, products).issue, 'totalInvalid');
});

test('Zod validates variants, expiry, image requirement and exact fils conversion for the editor and API', async () => {
  assert.equal(bundleOfferSchema.safeParse({ ...values, expiresAt: '2026-02-30T00:00:00Z' }).success, false);
  assert.equal(bundleOfferSchema.safeParse({ ...values, regularFils: 7550 }).success, false);
  assert.equal(bundleOfferSchema.safeParse({ ...values, items: [{ ...items[0], quantity: 0 }] }).success, false);
  assert.equal(makeOfferFormSchema(products).safeParse({ ...offerDefaults(), title, description: title, items }).success, false);
  const fields = { ...offerDefaults(), title, description: title, items, discount: '.550', image: await png('red') };
  assert.deepEqual(makeOfferFormSchema(products).parse(fields).values, { ...values, startsAt: null });
  assert.equal(makeOfferFormSchema(products).safeParse({ ...fields, discount: '0.5501' }).success, false);
  const huge = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'large.png', { type: 'image/png' });
  assert.equal(offerImageSchema.safeParse(huge).success, false);
});

test('offer allocation uses atomic increments and recovers from concurrent initial upserts', async (t) => {
  let value = 0;
  const calls = t.mock.method(OfferCounter, 'findOneAndUpdate', async (filter, increment, options) => {
    assert.deepEqual(filter, { _id: 'bundle-offer' });
    assert.deepEqual(increment, { $inc: { value: 1 } });
    assert.equal(options.returnDocument, 'after');
    if (value === 0 && options.upsert) {
      value++;
      throw Object.assign(new Error('duplicate'), { code: 11000 });
    }
    return { value: ++value };
  });
  const codes = await Promise.all(Array.from({ length: 20 }, allocateOfferCode));
  assert.equal(new Set(codes).size, 20);
  assert.ok(codes.includes('OFF-0002'));
  assert.equal(calls.mock.callCount(), 21);
  assert.ok(BundleOffer.schema.indexes().some(([keys, options]) => keys.code === 1 && options.unique));
});

test('protected offers CRUD recalculates live prices and stores, serves and replaces processed JPEGs', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/bundle_test';
  const collection = await import('../app/api/admin/offers/route.ts');
  const item = await import('../app/api/admin/offers/[id]/route.ts');
  const imageRoute = await import('../app/uploads/offers/[filename]/route.ts');
  const catalog = new Map(structuredClone(products));
  const records = new Map();
  const connection = t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(BundleOffer, 'init', async () => BundleOffer);
  let sequence = 0;
  t.mock.method(OfferCounter, 'findOneAndUpdate', async () => ({ value: ++sequence }));
  t.mock.method(Product, 'find', (filter) => ({
    select: async () => Array.from(catalog.entries()).filter(([key]) => filter._id.$in.includes(key))
      .map(([key, value]) => Product.hydrate({ ...value, _id: key })),
  }));
  const metadata = (stored) => {
    const record = { ...stored };
    delete record.imageBytes;
    return BundleOffer.hydrate(record, { imageBytes: 0 });
  };
  t.mock.method(BundleOffer, 'find', (filter = {}) => ({
    sort: async () => Array.from(records.values()).filter(record => (
      (!filter.code || record.code === filter.code)
      && (!filter._id || record._id.toString() === filter._id)
      && (filter.isActive === undefined || record.isActive === filter.isActive)
      && (!filter.$or || !record.expiresAt || record.expiresAt > filter.$or[1].expiresAt.$gt)
    )).map(metadata),
  }));
  t.mock.method(BundleOffer, 'findById', async (key) => records.has(key) ? metadata(records.get(key)) : null);
  t.mock.method(BundleOffer, 'findByIdAndDelete', async (key) => records.delete(key));
  t.mock.method(BundleOffer, 'findOne', ({ code }) => ({
    select: async () => {
      const record = [...records.values()].find((item) => item.code === code);
      return record && BundleOffer.hydrate(record);
    },
  }));
  t.mock.method(BundleOffer.prototype, 'save', async function () {
    await this.validate();
    const key = this._id.toString();
    this.updatedAt = new Date();
    records.set(key, { ...records.get(key), ...this.toObject() });
    return this;
  });

  adminUserFixture(t);
  const cookies = { cookie: ADMIN_COOKIE + '=' + await adminSessionToken(adminIdentity) };
  async function send(method, key, payload, file, authorized = true) {
    const body = payload && new FormData();
    if (body) body.set('offer', JSON.stringify(payload));
    if (file) body.set('image', file);
    const request = new NextRequest('http://localhost/api/admin/offers' + (key ? '/' + key : ''),
      { method, headers: authorized ? cookies : {}, body });
    const response = key ? await item[method](request, { params: Promise.resolve({ id: key }) }) : await collection[method](request);
    return { status: response.status, body: await response.json() };
  }
  async function getImage(filename, authorized = true) {
    return imageRoute.GET(new NextRequest('http://localhost/uploads/offers/' + filename,
      { headers: authorized ? cookies : {} }), { params: Promise.resolve({ filename }) });
  }

  assert.equal((await send('GET', undefined, undefined, undefined, false)).status, 401);
  assert.equal((await send('DELETE', id(1), undefined, undefined, false)).status, 401);
  assert.equal((await getImage('invalid.jpg', false)).status, 404);
  assert.equal(connection.mock.callCount(), 0);
  assert.equal((await send('POST', undefined, values)).body.code, 'imageRequired');
  const corrupt = new File(['not an image'], 'corrupt.png', { type: 'image/png' });
  assert.equal((await send('POST', undefined, values, corrupt)).body.code, 'imageInvalid');

  const first = await send('POST', undefined, values, await png('red'));
  assert.equal(first.status, 201);
  const entry = first.body.offer;
  assert.equal(entry.type, 'bundle');
  assert.equal(entry.imageUrl, '/uploads/offers/OFF-0001-img.jpg');
  assert.equal(entry.pricing.finalFils, 7000);
  assert.equal((await send('POST', undefined, values, await png('green'))).body.offer.code, 'OFF-0002');
  assert.equal((await send('GET')).body.offers.length, 2);
  assert.equal(Object.hasOwn(records.get(entry._id), 'pricing'), false);
  const { getOffers, getOfferById } = await import('../data/offers.ts');
  const publicOffers = await getOffers();
  assert.equal(publicOffers.length, 2);
  assert.equal(publicOffers[0].originalPriceMinor, 7550);
  assert.equal(publicOffers[0].reducedPriceMinor, 7000);
  assert.equal(publicOffers[0].items[0].optionKey, 'small');
  assert.equal(publicOffers[0].items[0].product.priceMinor, 3175);
  assert.equal(publicOffers[0].expiresAt, null);
  assert.equal(publicOffers[0].productImage, entry.imageUrl);
  assert.equal(Object.hasOwn(publicOffers[0], 'imageBytes'), false);
  assert.equal((await getOfferById(entry._id))._id, entry._id);
  assert.equal(await getOfferById('invalid'), undefined);

  const filename = 'OFF-0001-img.jpg';
  assert.equal((await getImage(filename, false)).status, 200);
  const image = await getImage(filename);
  assert.equal(image.headers.get('content-type'), 'image/jpeg');
  assert.equal(image.headers.get('cache-control'), 'private, no-store');
  const initial = Buffer.from(await image.arrayBuffer());
  assert.equal((await sharp(initial).metadata()).format, 'jpeg');
  const edited = await send('PUT', entry._id, { ...values, isActive: false, expiresAt: '2099-09-20T12:00:00Z' });
  assert.equal(edited.body.offer.isActive, false);
  assert.equal(edited.body.offer.expiresAt, '2099-09-20T12:00:00.000Z');
  assert.equal(await getOfferById(entry._id), undefined);
  assert.equal((await getImage(filename, false)).status, 404);
  assert.deepEqual(Buffer.from(await (await getImage(filename)).arrayBuffer()), initial);
  assert.equal((await send('PUT', entry._id, { ...values, expiresAt: '2020-01-01T00:00:00Z' })).body.code, 'expiryPast');
  assert.equal(await getOfferById(entry._id), undefined);
  assert.equal((await getImage(filename, false)).status, 404);
  assert.equal((await send('PUT', entry._id, values, await png('blue'))).status, 200);
  assert.notDeepEqual(Buffer.from(await (await getImage(filename)).arrayBuffer()), initial);

  catalog.get(id(1)).available_options.small = 500;
  assert.equal((await send('GET', entry._id)).body.offer.pricing.finalFils, 1650);
  assert.equal((await getOfferById(entry._id)).reducedPriceMinor, 1650);
  assert.equal((await send('PUT', entry._id, { ...values, discountFils: 2200 })).body.code, 'discountTooLarge');
  catalog.get(id(2)).availability = false;
  assert.deepEqual(await getOffers(), []);
  assert.equal((await getImage(filename, false)).status, 404);
  assert.equal((await send('GET', entry._id)).body.offer.pricing.issue, 'productUnavailable');
  assert.equal((await send('PUT', entry._id, values)).status, 400);
  assert.equal((await send('DELETE', entry._id)).body.deleted, true);
  assert.equal((await getImage(filename)).status, 404);
  assert.equal((await send('GET', entry._id)).status, 404);
});
