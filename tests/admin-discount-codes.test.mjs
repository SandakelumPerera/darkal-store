import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server.js';
import { ADMIN_COOKIE, adminSessionToken } from '../lib/admin-auth.ts';
import { adminIdentity, adminUserFixture } from './helpers/admin-user-fixture.mjs';
import { parseDiscountCode } from '../lib/discount-code-validation.ts';
import DiscountCode from '../models/DiscountCode.ts';
import { selectReceiptPromotion } from '../lib/discount-receipt-promotion.ts';
import { orderPlacedEmail } from '../lib/email/order-templates.ts';
import { maximumDiscountExpiry } from '../utils/discount-code.ts';
import {
  discountCodeDefaults, discountCodeFormSchema, toLocalDiscountExpiry,
} from '../components/admin/discount-codes/discount-code-form-schema.ts';

function submission(changes = {}) {
  return { code: ' save7 ', description: { en: 'Get 7% off your next order.', ar: 'احصل على خصم ٧٪ من طلبك القادم.' },
    showInOrderReceipt: false, type: 'percentage', value: 7, minimumSubtotalFils: 0, isActive: true, ...changes };
}

test('discount descriptions are required in both languages on client and server', async () => {
  const now = new Date('2026-01-31T12:30:00Z');
  const missing = submission();
  delete missing.description;
  assert.throws(() => parseDiscountCode(missing, now, now), /descriptionRequired/);
  for (const description of [{ en: 'English', ar: ' ' }, { en: '', ar: 'عربي' }]) {
    assert.throws(() => parseDiscountCode(submission({ description }), now, now), /descriptionRequired/);
    assert.equal(discountCodeFormSchema(undefined, () => now).safeParse({ ...discountCodeDefaults(),
      code: 'SAVE7', value: '7', description }).success, false);
    await assert.rejects(new DiscountCode({ ...submission({ description }), createdAt: now }).validate());
  }
});

test('receipt promotion chooses one enabled, current code deterministically', async (t) => {
  const now = new Date('2026-02-01T12:00:00Z');
  const candidates = [
    { ...submission({ code: 'OLD', showInOrderReceipt: true }), createdAt: new Date('2026-01-30'), expiresAt: new Date('2026-02-05') },
    { ...submission({ code: 'LATE', showInOrderReceipt: true }), createdAt: new Date('2026-01-31'), startsAt: new Date('2026-02-02'), expiresAt: new Date('2026-02-05') },
    { ...submission({ code: 'HIDDEN' }), createdAt: new Date('2026-01-31'), expiresAt: new Date('2026-02-05') },
    { ...submission({ code: 'DISABLED', showInOrderReceipt: true, isActive: false }), createdAt: new Date('2026-01-31'), expiresAt: new Date('2026-02-05') },
    { ...submission({ code: 'EXPIRED', showInOrderReceipt: true }), createdAt: new Date('2026-01-31'), expiresAt: now },
    { ...submission({ code: 'BEST', showInOrderReceipt: true }), createdAt: new Date('2026-01-31'), expiresAt: new Date('2026-02-05') },
  ];
  t.mock.method(DiscountCode, 'findOne', (filter) => ({ sort: async (order) => {
    assert.deepEqual(order, { createdAt: -1, code: 1 });
    return candidates.filter(item => item.showInOrderReceipt === filter.showInOrderReceipt
      && item.isActive === filter.isActive && item.expiresAt > filter.expiresAt.$gt
      && (!item.startsAt || item.startsAt <= now))
      .sort((a, b) => b.createdAt - a.createdAt || a.code.localeCompare(b.code))[0] ?? null;
  } }));
  assert.equal((await selectReceiptPromotion(now)).code, 'BEST');
  candidates.length = 0;
  assert.equal(await selectReceiptPromotion(now), null);
});

test('receipt promotion renders localized descriptions without changing totals', (t) => {
  const previous = process.env.APP_ORIGIN;
  process.env.APP_ORIGIN = 'https://example.com';
  t.after(() => { if (previous === undefined) delete process.env.APP_ORIGIN; else process.env.APP_ORIGIN = previous; });
  const order = { reference: 'CS-20260201-ABCDEF123456', snapshot: {
    customer: { firstName: 'A', lastName: 'B' },
    quotation: { items: [], originalMerchandiseTotalFils: 5000, merchandiseSubtotalFils: 5000,
      finalMerchandiseTotalFils: 5000, fulfillment: { method: 'PICKUP', deliveryFeeFils: 0,
        pickupLocation: { name: { en: 'Store', ar: 'المتجر' }, address: { en: 'Amman', ar: 'عمّان' },
          instructions: { en: '', ar: '' } } }, finalPayableTotalFils: 5000 },
  } };
  const promotion = { code: 'CODE20', description: { en: 'Get 20% off your next order.', ar: 'خصم ٢٠٪ على طلبك القادم.' },
    expiresAt: new Date('2026-02-05T12:00:00Z'), minimumSubtotalFils: 3000 };
  const en = orderPlacedEmail(order, 'en', promotion);
  const ar = orderPlacedEmail(order, 'ar', promotion);
  assert.match(en.text, /CODE20\nGet 20% off your next order/);
  assert.match(ar.text, /CODE20\nخصم ٢٠٪ على طلبك القادم/);
  assert.doesNotMatch(en.text, /Use CODE20 to use CODE20/);
  assert.match(en.text, /Minimum order subtotal: JOD\s*3\.00/);
  assert.match(en.text, /Valid until:/);
  assert.match(en.html, /Total \(cash on delivery\)/);
  assert.doesNotMatch(orderPlacedEmail(order, 'en').text, /CODE20/);
});

test('discount validity uses seven days by default and one calendar month from creation', () => {
  const createdAt = new Date('2026-01-31T12:30:00.000Z');
  const maximum = '2026-02-28T12:30:00.000Z';
  assert.equal(parseDiscountCode(submission(), createdAt, createdAt).expiresAt.toISOString(), '2026-02-07T12:30:00.000Z');
  assert.equal(maximumDiscountExpiry(createdAt).toISOString(), maximum);
  assert.equal(maximumDiscountExpiry(new Date('2028-01-31T12:30:00Z')).toISOString(), '2028-02-29T12:30:00.000Z');
  assert.equal(maximumDiscountExpiry(new Date('2026-12-31T12:30:00Z')).toISOString(), '2027-01-31T12:30:00.000Z');
  assert.doesNotThrow(() => parseDiscountCode(submission({ expiresAt: maximum }), createdAt, createdAt));
  assert.throws(() => parseDiscountCode(submission({ expiresAt: '2026-02-28T12:30:00.001Z' }), createdAt, createdAt), /expiryLimit/);
  assert.throws(() => parseDiscountCode(submission({ expiresAt: '2026-02-30T12:30:00.000Z' }), createdAt, createdAt), /expiryInvalid/);
  assert.throws(() => parseDiscountCode(submission({ expiresAt: null }), createdAt, createdAt), /expiryInvalid/);
});

test('discount edits preserve the original expiry window and reject past expiry even when unchanged', () => {
  const createdAt = new Date('2026-01-31T12:30:00Z');
  const previous = new Date('2026-02-07T12:30:00Z');
  const now = new Date('2026-02-20T12:30:00Z');
  const input = submission({ isActive: false, expiresAt: previous.toISOString() });
  assert.throws(() => parseDiscountCode(input, createdAt, now, previous), /expiryPast/);
  assert.throws(() => parseDiscountCode({ ...input, expiresAt: '2026-03-01T12:30:00Z' }, createdAt, now, previous), /expiryLimit/);
  assert.throws(() => parseDiscountCode({ ...input, expiresAt: '2026-02-08T12:30:00Z' }, createdAt, now, previous), /expiryPast/);
  assert.throws(() => parseDiscountCode({ ...input, expiresAt: undefined }, createdAt, now, previous), /expiryInvalid/);
});

test('discount form converts JOD to integer fils and preserves exact stored expiry on edit', () => {
  const now = new Date('2026-01-31T12:30:00Z');
  const input = {
    ...discountCodeDefaults(undefined, now), code: ' save7 ', description: submission().description, type: 'fixed', value: '2.375',
    minimumSubtotal: '10.001', expiresAt: toLocalDiscountExpiry(new Date('2026-02-07T12:30:00.123Z')),
  };
  const schema = discountCodeFormSchema(undefined, () => now);
  const output = schema.parse(input);
  assert.deepEqual(output, submission({
    code: 'SAVE7', type: 'fixed', value: 2375, minimumSubtotalFils: 10001, expiresAt: '2026-02-07T12:30:00.123Z',
    startsAt: '2026-01-31T12:31:00.000Z',
  }));
  assert.equal(schema.parse({ ...input, value: '.005' }).value, 5);
  assert.equal(schema.safeParse({ ...input, value: '2.3751' }).success, false);
  assert.equal(schema.safeParse({ ...input, minimumSubtotal: '-0.001' }).success, false);
  assert.equal(schema.safeParse({ ...input, type: 'percentage', value: '100.5' }).success, false);
  assert.equal(schema.safeParse({ ...input, type: 'percentage', value: '100' }).success, true);
  const entry = { ...output, _id: 'one', createdAt: now.toISOString(), updatedAt: now.toISOString() };
  const edited = discountCodeFormSchema(entry, () => now).parse(discountCodeDefaults(entry));
  assert.equal(edited.expiresAt, output.expiresAt);
});

test('Mongoose enforces normalized unique codes, integer amounts and the persisted expiry window', async () => {
  const createdAt = new Date('2026-01-31T12:30:00Z');
  const valid = new DiscountCode({ ...submission(), createdAt });
  await valid.validate();
  assert.equal(valid.code, 'SAVE7');
  assert.equal(valid.expiresAt.toISOString(), '2026-02-07T12:30:00.000Z');
  assert.ok(DiscountCode.schema.indexes().some(([keys, options]) => keys.code === 1 && options.unique));
  const edited = DiscountCode.hydrate(valid.toObject());
  edited.set('createdAt', new Date('2026-02-08T12:30:00Z'));
  assert.equal(edited.createdAt.toISOString(), createdAt.toISOString());
  edited.set({ value: 100.5, minimumSubtotalFils: 1.5, expiresAt: new Date('2026-03-01T12:30:00Z') });
  await assert.rejects(edited.validate(), (error) => {
    assert.deepEqual(Object.keys(error.errors).sort(), ['expiresAt', 'minimumSubtotalFils', 'value']);
    return true;
  });
});

test('protected discount-code routes handle CRUD, duplicates, validation and status', async (t) => {
  adminUserFixture(t);
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/discount_code_test';
  const collection = await import('../app/api/admin/discount-codes/route.ts');
  const item = await import('../app/api/admin/discount-codes/[id]/route.ts');
  const records = new Map();
  const connection = t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(DiscountCode, 'init', async () => DiscountCode);
  t.mock.method(DiscountCode, 'find', () => ({
    sort: async () => Array.from(records.values(), (entry) => DiscountCode.hydrate(entry)).reverse(),
  }));
  t.mock.method(DiscountCode, 'findById', async (id) => records.has(id) ? DiscountCode.hydrate(records.get(id)) : null);
  t.mock.method(DiscountCode, 'findByIdAndDelete', async (id) => {
    const entry = records.get(id);
    records.delete(id);
    return entry;
  });
  t.mock.method(DiscountCode.prototype, 'save', async function () {
    await this.validate();
    const id = this._id.toString();
    if ([...records].some(([key, entry]) => key !== id && entry.code === this.code)) {
      throw Object.assign(new Error('duplicate key'), { code: 11000 });
    }
    this.updatedAt = new Date();
    records.set(id, this.toObject());
    return this;
  });

  async function request(method, id, body, authenticated = true) {
    const path = '/api/admin/discount-codes' + (id ? '/' + id : '');
    const headers = authenticated ? { cookie: ADMIN_COOKIE + '=' + await adminSessionToken(adminIdentity) } : {};
    const req = new NextRequest('http://localhost' + path, { method, headers, body: body && JSON.stringify(body) });
    const response = id ? await item[method](req, { params: Promise.resolve({ id }) }) : await collection[method](req);
    return { status: response.status, body: await response.json() };
  }

  for (const [method, id] of [['GET'], ['POST'], ['GET', 'test'], ['PUT', 'test'], ['DELETE', 'test']]) {
    assert.equal((await request(method, id, undefined, false)).status, 401);
  }
  assert.equal(connection.mock.callCount(), 0);
  assert.equal((await request('GET', 'invalid')).status, 400);
  assert.equal((await request('POST', undefined, submission({ value: 101 }))).body.code, 'percentageInvalid');
  assert.equal((await request('POST', undefined, submission({ type: 'fixed', value: 0 }))).body.code, 'amountInvalid');
  assert.equal((await request('POST', undefined, submission({ minimumSubtotalFils: -1 }))).body.code, 'subtotalInvalid');
  assert.equal((await request('POST', undefined, submission({ isActive: 'false' }))).status, 400);

  const created = await request('POST', undefined, submission());
  assert.equal(created.status, 201);
  const entry = created.body.discountCode;
  assert.equal(entry.code, 'SAVE7');
  assert.equal(Date.parse(entry.expiresAt) - Date.parse(entry.createdAt), 7 * 86400000);
  assert.equal((await request('POST', undefined, submission({ code: 'Save7' }))).status, 409);
  const second = (await request('POST', undefined, submission({ code: 'other' }))).body.discountCode;
  assert.equal((await request('PUT', second._id, submission({ expiresAt: second.expiresAt }))).body.code, 'duplicateCode');
  assert.equal((await request('GET')).body.discountCodes.length, 2);
  assert.deepEqual((await request('GET', entry._id)).body.discountCode, entry);

  const overLimit = new Date(maximumDiscountExpiry(new Date(entry.createdAt)).getTime() + 1).toISOString();
  assert.equal((await request('PUT', entry._id, submission({ expiresAt: overLimit }))).body.code, 'expiryLimit');
  const edit = submission({ code: 'renamed', type: 'fixed', value: 1251, minimumSubtotalFils: 5000, isActive: false, expiresAt: entry.expiresAt });
  const edited = (await request('PUT', entry._id, edit)).body.discountCode;
  assert.deepEqual(edited, { ...edit, code: 'RENAMED', _id: entry._id, createdAt: entry.createdAt, updatedAt: edited.updatedAt });
  assert.equal((await request('PUT', entry._id, { ...edit, isActive: true })).body.discountCode.isActive, true);
  assert.equal((await request('DELETE', entry._id)).body.deleted, true);
  assert.equal((await request('GET', entry._id)).status, 404);
  assert.equal((await request('DELETE', entry._id)).status, 404);
});
