import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';
import { adminOrderFixture } from './helpers/admin-order-fixture.mjs';
import { orderPlacedEmail, orderStatusEmail } from '../lib/email/order-templates.ts';
import { orderEmailLocale } from '../lib/email/order-locale.ts';
import { formatPrice } from '../utils/money.ts';
import { placeGuestOrder } from '../lib/checkout-api.ts';

test('email locale validates the header and honors Accept-Language weights and exclusions', () => {
  for (const [headers, expected] of [
    [{ 'x-locale': 'ar', 'accept-language': 'en' }, 'ar'],
    [{ 'x-locale': 'EN', 'accept-language': 'ar' }, 'en'],
    [{ 'x-locale': '<script>', 'accept-language': 'fr, ar-JO;q=0.9, en;q=0.5' }, 'ar'],
    [{ 'accept-language': 'ar;q=0,en;q=0.7' }, 'en'],
    [{ 'accept-language': 'ar;q=0.3,en-US;q=0.9' }, 'en'],
    [{ 'accept-language': 'ar;q=invalid' }, 'en'], [{}, 'en'],
  ]) assert.equal(orderEmailLocale(new Headers(headers)), expected);
});

test('new order sends once after persistence and replays preserve the original email locale', async (t) => {
  const f = await guestOrderFixture(t);
  const input = await f.input();
  const key = randomUUID();
  let storedAtSend = false;
  f.emailFetch.mock.mockImplementation(async (_url, options) => {
    storedAtSend = f.orders.size === 1;
    f.emails.push(JSON.parse(options.body));
    return new Response(null, { status: 201 });
  });
  const created = await f.post(input, { key, headers: { 'x-locale': 'ar' } });
  assert.equal(created.status, 201);
  assert.equal(storedAtSend, true);
  assert.equal(f.emails.length, 1);
  assert.deepEqual(f.emails[0].to, [{ email: input.customer.email.toLowerCase() }]);
  assert.match(f.emails[0].htmlContent, /dir="rtl"/);
  assert.match(f.emails[0].htmlContent, new RegExp(`/ar/orders/${created.body.order.reference}`));
  assert.equal(f.orders.get(created.body.order.reference).customerLocale, 'ar');
  assert.equal((await f.post(input, { key, headers: { 'x-locale': 'en' } })).status, 200);
  assert.equal(f.emails.length, 1);
  const noEmail = { ...await f.input(), emailOrderSummary: false,
    customer: { ...input.customer, email: '' } };
  const silent = await f.post(noEmail, { key: randomUUID() });
  assert.equal(silent.status, 201);
  assert.equal(silent.body.order.snapshot.emailOrderSummary, false);
  assert.equal(silent.body.order.snapshot.customer.email, undefined);
  assert.equal(f.emails.length, 1);
});

test('concurrent idempotent inserts send exactly one placement email', async (t) => {
  const f = await guestOrderFixture(t);
  const input = await f.input();
  const key = randomUUID();
  const responses = await Promise.all([f.post(input, { key }), f.post(input, { key })]);
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 201]);
  assert.equal(f.emails.length, 1);
});

test('checkout sends locale as a header without adding it to the strict order body', async (t) => {
  const f = await guestOrderFixture(t);
  const input = await f.input();
  const created = await f.post(input);
  const key = randomUUID();
  f.emailFetch.mock.mockImplementation(async (url, options) => {
    assert.equal(url, '/api/orders');
    assert.equal(options.headers['x-locale'], 'ar');
    assert.equal(options.headers['Idempotency-Key'], key);
    assert.deepEqual(JSON.parse(options.body), input);
    return Response.json(created.body, { status: 201 });
  });
  const result = await placeGuestOrder(input, key, 'ar');
  assert.equal(result.reference, created.body.order.reference);
});

for (const failure of ['provider', 'network', 'timeout', 'configuration']) {
  test(`Brevo ${failure} does not fail order creation or admin status changes`, async (t) => {
    const f = await adminOrderFixture(t);
    const logs = t.mock.method(console, 'error', () => {});
    if (failure === 'configuration') delete process.env.BREVO_API_KEY;
    if (failure === 'provider') f.emailFetch.mock.mockImplementation(async () => new Response('private response', { status: 503 }));
    if (failure === 'network') f.emailFetch.mock.mockImplementation(async () => { throw new Error('private network detail'); });
    if (failure === 'timeout') {
      const controller = new AbortController();
      t.mock.method(AbortSignal, 'timeout', ms => { assert.equal(ms, 5000); return controller.signal; });
      f.emailFetch.mock.mockImplementation(async () => { controller.abort(); throw controller.signal.reason; });
    }
    const input = await f.input();
    const key = randomUUID();
    const created = await f.post(input, { key });
    assert.equal(created.status, 201);
    const reference = created.body.order.reference;
    assert.ok(f.orders.has(reference));
    assert.equal((await f.post(input, { key })).status, 200);
    const updated = await f.admin('PATCH', reference, { action: 'ACCEPT', revision: 0 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.order.orderStatus, 'CONFIRMED');
    assert.equal(updated.body.order.revision, 1);
    assert.equal(logs.mock.callCount(), 2);
    assert.doesNotMatch(JSON.stringify(logs.mock.calls.map(call => call.arguments)), /private/);
  });
}

test('all admin transitions send localized status emails only after committed revision updates', async (t) => {
  const f = await adminOrderFixture(t);
  const created = await f.post(await f.input(), { headers: { 'accept-language': 'ar-JO' } });
  const reference = created.body.order.reference;
  for (const [revision, action, expectedSubject] of [
    [0, 'ACCEPT', 'تم تأكيد طلبك'], [1, 'OUT_FOR_DELIVERY', 'تم شحن طلبك'], [2, 'COMPLETE', 'تم إكمال طلبك'],
  ]) {
    const count = f.emails.length;
    const result = await f.admin('PATCH', reference, { action, revision });
    assert.equal(result.status, 200);
    assert.equal(f.emails.length, count + 1);
    assert.match(f.emails.at(-1).subject, new RegExp(expectedSubject));
    assert.match(f.emails.at(-1).htmlContent, /dir="rtl"/);
    assert.equal(result.body.order.revision, revision + 1);
    assert.equal((await f.admin('PATCH', reference, { action, revision })).status, 409);
    assert.equal(f.emails.length, count + 1);
  }
  const other = await f.create();
  const result = await f.admin('PATCH', other.reference, { action: 'CANCEL', revision: 0 });
  assert.equal(result.status, 200);
  assert.match(f.emails.at(-1).subject, /Your order has been cancelled/);
});

test('out-for-delivery updates fulfillment and history atomically and rejects repeat or fulfilled transitions', async (t) => {
  const f = await adminOrderFixture(t);
  const saved = await f.create();
  const record = f.orders.get(saved.reference);
  assert.equal((await f.admin('PATCH', saved.reference, { action: 'OUT_FOR_DELIVERY', revision: 0 })).status, 409);
  record.orderStatus = 'CONFIRMED';
  const count = f.emails.length;
  const responses = await Promise.all([0, 1].map(() => f.admin('PATCH', saved.reference, { action: 'OUT_FOR_DELIVERY', revision: 0 })));
  assert.deepEqual(responses.map(response => response.status).sort(), [200, 409]);
  assert.equal(record.orderStatus, 'SHIPPED');
  assert.equal(record.fulfillmentStatus, 'OUT_FOR_DELIVERY');
  assert.equal(record.paymentStatus, 'UNPAID');
  assert.deepEqual(record.snapshot, saved.snapshot);
  assert.equal(record.statusHistory.at(-1).fulfillmentStatus, 'OUT_FOR_DELIVERY');
  assert.equal(record.statusHistory.length, 2);
  assert.equal(f.emails.length, count + 1);
  assert.equal((await f.admin('PATCH', saved.reference, { action: 'OUT_FOR_DELIVERY', revision: 1 })).status, 409);
  record.fulfillmentStatus = 'FULFILLED';
  assert.equal((await f.admin('PATCH', saved.reference, { action: 'OUT_FOR_DELIVERY', revision: 1 })).status, 409);
  assert.equal(f.emails.length, count + 1);
});

test('bilingual templates escape customer, item, option and address HTML while retaining plain text', async (t) => {
  const f = await guestOrderFixture(t);
  const created = await f.post(await f.input());
  const order = created.body.order;
  order.snapshot.customer.firstName = '<img src=x onerror=alert(1)>';
  order.snapshot.quotation.items[0].presentation = { name: { en: 'Pepper & <script>', ar: 'فلفل & <script>' } };
  order.snapshot.quotation.items[0].optionKey = '<large>';
  order.snapshot.deliveryAddress.streetAddress = '<script>street</script>';
  for (const locale of ['en', 'ar']) {
    const email = orderPlacedEmail(order, locale);
    assert.match(email.html, new RegExp(`lang="${locale}" dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`));
    assert.match(email.html, /&lt;img/);
    assert.match(email.html, /&amp; &lt;script&gt;/);
    assert.match(email.html, /&lt;large&gt;/);
    assert.doesNotMatch(email.html, /<script>|<img/);
    assert.ok(email.text.includes('<script>street</script>'));
    assert.ok(email.text.includes(formatPrice(order.snapshot.quotation.finalPayableTotalFils, locale)));
    assert.ok(email.text.includes(order.reference));
    for (const status of ['CONFIRMED', 'SHIPPED', 'COMPLETED', 'CANCELLED']) {
      const update = orderStatusEmail(order, status, locale);
      assert.match(update.html, /&lt;img/);
      assert.ok(update.text.includes(order.reference));
    }
  }
  const pickup = (await f.post(await f.input('PICKUP'))).body.order;
  assert.match(orderPlacedEmail(pickup, 'en').text, /Pickup location/);
});
