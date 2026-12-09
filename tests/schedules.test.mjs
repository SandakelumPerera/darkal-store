import assert from 'node:assert/strict';
import { catalogImage } from './helpers/catalog-image-fixture.mjs';
import test from 'node:test';
import { readOfferForm } from '../lib/admin-bundle-offer-http.ts';
import { parseProductForm } from '../lib/product-form-parser.ts';
import { parseDiscountCode } from '../lib/discount-code-validation.ts';
import { scheduleError } from '../utils/schedule.ts';
import { calculateOptionPrice } from '../utils/option-pricing.ts';
import { calculateCartQuotation } from '../lib/cart-pricing.ts';
import { discountCodeFormSchema, discountCodeDefaults } from '../components/admin/discount-codes/discount-code-form-schema.ts';
import { createEmptyProductForm, createPriceOption } from '../components/admin/products/product-form-data.ts';
import { productFormSchema } from '../components/admin/products/product-form-schema.ts';
import { makeOfferFormSchema, offerDefaults } from '../components/admin/offers/offer-form-schema.ts';
import { toLocalDateInput } from '../utils/local-date-input.ts';
import { bundleOfferStatus } from '../data/bundle-offer.ts';
import Product from '../models/Product.ts';
import BundleOffer from '../models/BundleOffer.ts';
import DiscountCode from '../models/DiscountCode.ts';

const id = '000000000000000000000001';
const text = { en: 'Spice box', ar: 'توابل' };
const past = '2000-01-01T12:00:00.000Z';
const future = '2099-01-01T12:00:00.000Z';
const later = '2099-01-02T12:00:00.000Z';
const offer = { title: text, description: text, items: [{ productId: id, optionKey: 'small', quantity: 2 }],
  isActive: true, discountFils: 100, expiresAt: later };
function offerRequest(values) {
  const form = new FormData();
  form.set('offer', JSON.stringify(values));
  return new Request('http://localhost/api/admin/offers', { method: 'POST', body: form });
}
function productRequest(schedule) {
  const form = new FormData();
  form.set('product', JSON.stringify({ categorySlug: 'spices', name: text, available_options: { small: 1000 },
    existingImages: ['https://example.com/spice.jpg'], optionDiscounts: {
      small: { percentage: 20, isActive: true, ...schedule },
    } }));
  return form;
}

test('API offer validation rejects past expiry/start and reversed ranges, and stores immediate starts', async () => {
  for (const [schedule, code] of [[{ expiresAt: past }, 'expiryPast'],
    [{ startsAt: past }, 'startPast'], [{ startsAt: later, expiresAt: future }, 'rangeInvalid']]) {
    await assert.rejects(readOfferForm(offerRequest({ ...offer, ...schedule })), (error) => error.code === code);
  }
  const scheduled = await readOfferForm(offerRequest({ ...offer, startsAt: future }));
  assert.equal(scheduled.values.startsAt, future);
  const before = Date.now();
  const immediate = await readOfferForm(offerRequest({ ...offer, startsAt: null }));
  assert.ok(Date.parse(immediate.values.startsAt) >= before);
  assert.ok(Date.parse(immediate.values.startsAt) <= Date.now());
});

test('API product discount validation rejects forged past/reversed ranges and retains both endpoints', () => {
  for (const schedule of [{ expiresAt: past }, { startsAt: past, expiresAt: later },
    { startsAt: later, expiresAt: future }]) {
    assert.throws(() => parseProductForm(productRequest(schedule)), /Invalid discount schedule/);
  }
  const saved = parseProductForm(productRequest({ startsAt: future, expiresAt: later })).values.optionDiscounts.get('small');
  assert.equal(saved.startsAt.toISOString(), future);
  assert.equal(saved.expiresAt.toISOString(), later);
  const before = Date.now();
  const immediate = parseProductForm(productRequest({ startsAt: null, expiresAt: later })).values.optionDiscounts.get('small');
  assert.ok(immediate.startsAt.getTime() >= before);
});

test('API coupon validation checks both endpoints against server time and preserves creation limits', () => {
  const now = new Date('2099-01-01T00:00:00Z');
  const values = { code: 'SAVE', type: 'percentage', value: 10, minimumSubtotalFils: 0, isActive: true,
    startsAt: future, expiresAt: later };
  const parsed = parseDiscountCode(values, now, now);
  assert.equal(parsed.startsAt.toISOString(), future);
  assert.equal(parsed.expiresAt.toISOString(), later);
  assert.throws(() => parseDiscountCode({ ...values, startsAt: past }, now, now), /startPast/);
  assert.throws(() => parseDiscountCode({ ...values, startsAt: later, expiresAt: future }, now, now), /rangeInvalid/);
  assert.equal(parseDiscountCode({ ...values, startsAt: null }, now, now).startsAt, now);
  assert.equal(scheduleError(new Date(future), new Date(later), Date.parse(future)), undefined);
});

test('client forms reject past dates and reversed ranges before submission', () => {
  const now = new Date('2099-01-01T00:00:00Z');
  const codes = discountCodeFormSchema(undefined, () => now);
  const fields = { ...discountCodeDefaults(), code: 'SAVE', value: '10', startsAt: toLocalDateInput(new Date(future)),
    expiresAt: toLocalDateInput(new Date(later)) };
  assert.equal(codes.safeParse(fields).success, true);
  assert.equal(codes.safeParse({ ...fields, startsAt: toLocalDateInput(new Date(past)) }).success, false);
  assert.equal(codes.safeParse({ ...fields, startsAt: fields.expiresAt, expiresAt: fields.startsAt }).success, false);
  const product = { ...createEmptyProductForm(), nameEn: 'Spices', nameAr: 'توابل', descriptionEn: 'Spices',
    descriptionAr: 'توابل', sku: 'SPC-0001', categorySlug: 'spices', savedImage: 'https://example.com/spice.jpg',
    options: [{ ...createPriceOption('small', '1'), enabled: true, percentage: '10', indefinite: false,
      startsAt: toLocalDateInput(new Date(future)), expiry: toLocalDateInput(new Date(later)) }] };
  assert.equal(productFormSchema.safeParse(product).success, true);
  assert.equal(productFormSchema.safeParse({ ...product, options: [{ ...product.options[0], expiry: toLocalDateInput(new Date(past)) }] }).success, false);
  const products = new Map([[id, { availability: true, status: true, available_options: { small: 1000 } }]]);
  const schema = makeOfferFormSchema(products, offer);
  const draft = { ...offerDefaults(), title: text, description: text, items: offer.items, discount: '0.1',
    expiresAt: toLocalDateInput(new Date(later)), startsAt: toLocalDateInput(new Date(future)) };
  assert.equal(schema.safeParse(draft).success, true);
  assert.equal(schema.safeParse({ ...draft, expiresAt: toLocalDateInput(new Date(past)) }).success, false);
});

test('scheduled products, bundles and coupons cannot discount or be purchased before activation', () => {
  const start = Date.parse(future), end = Date.parse(later);
  const discount = { percentage: 20, isActive: true, startsAt: new Date(start), expiresAt: new Date(end) };
  assert.equal(calculateOptionPrice(1000, discount, start - 1).finalPrice, 1000);
  assert.equal(calculateOptionPrice(1000, discount, start).finalPrice, 800);
  assert.equal(calculateOptionPrice(1000, discount, end).finalPrice, 1000);
  const product = { type: 'product', productId: id, optionKey: 'small', quantity: 1 };
  const bundle = { type: 'bundle', offerId: id, quantity: 1 };
  const data = { products: new Map([[id, { availability: true, status: true, available_options: { small: 1000 },
    optionDiscounts: { small: discount } }]]), offers: new Map([[id, { ...offer, startsAt: new Date(start), expiresAt: new Date(end) }]]),
    discountCode: { code: 'SAVE', type: 'percentage', value: 10, minimumSubtotalFils: 0, isActive: true,
      startsAt: new Date(start), expiresAt: new Date(end) } };
  const quote = (items, clock, code) => calculateCartQuotation({ items, ...(code ? { discountCode: code } : {}) }, data, clock);
  assert.equal(quote([product], start - 1).items[0].effectiveUnitPriceFils, 1000);
  assert.throws(() => quote([bundle], start - 1), (error) => error.issues[0].code === 'offerUnavailable');
  assert.throws(() => quote([product], start - 1, 'SAVE'), (error) => error.issues[0].code === 'codeDisabled');
  assert.equal(quote([product, bundle], start, 'SAVE').items.length, 2);
  assert.equal(bundleOfferStatus({ ...offer, startsAt: future, pricing: { regularFils: 2000, finalFils: 1900 } }, start - 1), 'scheduled');
});

test('database schemas store validity per product option, offer and code, enforcing endpoint ordering', async () => {
  assert.equal(Product.schema.path('optionDiscounts.$*.startsAt').instance, 'Date');
  assert.equal(Product.schema.path('optionDiscounts.$*.expiresAt').instance, 'Date');
  assert.equal(Product.schema.path('startsAt'), undefined);
  const product = new Product({ sku: 'SPC-0001', name: text, description: text, category: text,
    available_options: { small: 1000, large: 2000 }, image: catalogImage('https://example.com/spice.jpg'),
    optionDiscounts: {
      small: { percentage: 10, isActive: true, startsAt: future, expiresAt: later },
      large: { percentage: 20, isActive: true, startsAt: later, expiresAt: '2099-01-03T12:00:00.000Z' },
    } });
  await product.validate();
  assert.notEqual(product.optionDiscounts.get('small').startsAt.getTime(), product.optionDiscounts.get('large').startsAt.getTime());
  product.optionDiscounts.get('small').expiresAt = new Date(future);
  await assert.rejects(product.validate(), (error) => Boolean(error.errors['optionDiscounts.small.expiresAt']));
  for (const Model of [BundleOffer, DiscountCode]) {
    assert.equal(Model.schema.path('startsAt').instance, 'Date');
    assert.equal(Model.schema.path('expiresAt').instance, 'Date');
  }
  const bundle = new BundleOffer({ ...offer, startsAt: future, code: 'OFF-0001',
    image: catalogImage('https://catalogfixture.ufs.sh/f/bundle') });
  await bundle.validate();
  bundle.expiresAt = new Date(future);
  await assert.rejects(bundle.validate(), (error) => Boolean(error.errors.expiresAt));
  const coupon = new DiscountCode({ code: 'SAVE', type: 'percentage', value: 10, minimumSubtotalFils: 0,
    isActive: true, startsAt: future, expiresAt: later, createdAt: new Date(Date.parse(future) - 86400000) });
  await coupon.validate();
  coupon.expiresAt = new Date(future);
  await assert.rejects(coupon.validate(), (error) => Boolean(error.errors.expiresAt));
});
