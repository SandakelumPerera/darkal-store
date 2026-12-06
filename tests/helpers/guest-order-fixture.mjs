import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server.js';
import Order from '../../models/Order.ts';
import OrderNotification from '../../models/OrderNotification.ts';
import GuestRateLimit from '../../models/GuestRateLimit.ts';
import { guestCheckoutCookie, issueGuestSession } from '../../lib/guest-checkout-security.ts';
import { cartDeliveryFixture, deliveryRequest } from './cart-delivery-fixture.mjs';

export async function guestOrderFixture(t) {
  const state = cartDeliveryFixture(t);
  const previous = Object.fromEntries(['GUEST_CHECKOUT_SECRET', 'APP_ORIGIN', 'ORDER_TRUSTED_IP_HEADER',
    'BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME']
    .map((key) => [key, process.env[key]]));
  process.env.GUEST_CHECKOUT_SECRET = 'test-only-dedicated-guest-checkout-secret-32-bytes';
  process.env.APP_ORIGIN = 'http://localhost';
  delete process.env.ORDER_TRUSTED_IP_HEADER;
  process.env.BREVO_API_KEY = 'test-only-brevo-key';
  process.env.BREVO_SENDER_EMAIL = 'store@example.com';
  process.env.BREVO_SENDER_NAME = 'Store';
  state.emails = [];
  state.emailFetch = t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    state.emails.push(JSON.parse(options.body));
    return new Response(null, { status: 201 });
  });
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const creation = await import('../../app/api/orders/route.ts');
  const confirmation = await import('../../app/api/orders/[reference]/route.ts');
  const bootstrap = await import('../../app/api/checkout/session/route.ts');
  state.orders = new Map();
  state.notifications = new Map();
  t.mock.method(OrderNotification, 'init', async () => OrderNotification);
  t.mock.method(OrderNotification, 'updateOne', async (filter, update) => {
    const old = state.notifications.get(filter.key);
    if (update.$setOnInsert && !old) state.notifications.set(filter.key, { ...update.$setOnInsert });
    else if (old) state.notifications.set(filter.key, { ...old, ...update.$set });
    return { acknowledged: true };
  });
  t.mock.method(OrderNotification, 'find', filter => ({ limit: async () => [...state.notifications.values()]
    .filter(item => item.reference === filter.reference && item.status === filter.status) }));
  t.mock.method(OrderNotification, 'findOneAndUpdate', async (filter, update) => {
    const old = state.notifications.get(filter.key);
    if (!old || old.status !== filter.status) return null;
    const next = { ...old, ...update.$set, attempts: old.attempts + (update.$inc?.attempts ?? 0) };
    state.notifications.set(filter.key, next);
    return next;
  });
  state.limits = new Map();
  state.session = issueGuestSession();
  state.saveCount = 0;
  state.failReferenceOnce = false;
  state.beforeSave = null;
  t.mock.method(Order, 'init', async () => Order);
  t.mock.method(GuestRateLimit, 'init', async () => GuestRateLimit);
  t.mock.method(GuestRateLimit, 'findOneAndUpdate', async (filter, update, options) => {
    assert.equal(options.returnDocument, 'after');
    const previous = state.limits.get(filter._id);
    const next = { ...previous, _id: filter._id, count: (previous?.count ?? 0) + update.$inc.count };
    state.limits.set(filter._id, next);
    return next;
  });
  t.mock.method(Order, 'findOne', (filter) => {
    const find = () => {
      const entry = [...state.orders.values()].find((value) =>
        Object.entries(filter).every(([key, expected]) => value[key] === expected));
      return entry ? Order.hydrate(structuredClone(entry)) : null;
    };
    return { select() { return this; }, readConcern(level) {
      assert.equal(level, 'majority');
      return Promise.resolve(find());
    } };
  });
  t.mock.method(Order.prototype, 'save', async function (options) {
    assert.equal(options.w, 'majority');
    await this.validate();
    if (state.beforeSave) await state.beforeSave();
    if (state.failReferenceOnce) {
      state.failReferenceOnce = false;
      throw Object.assign(new Error('reference collision'), { code: 11000, keyPattern: { reference: 1 } });
    }
    if ([...state.orders.values()].some((value) => value.guestSessionHash === this.guestSessionHash
      && value.idempotencyKeyHash === this.idempotencyKeyHash)) {
      throw Object.assign(new Error('idempotency collision'), { code: 11000, keyPattern: { guestSessionHash: 1, idempotencyKeyHash: 1 } });
    }
    this.createdAt = this.updatedAt = new Date();
    state.orders.set(this.reference, structuredClone({ ...this.toObject(), _id: this._id.toString() }));
    state.saveCount++;
    return this;
  });
  const cookie = (session) => session ? `${guestCheckoutCookie}=${session.token}` : '';
  const request = (url, options = {}) => new NextRequest(`http://localhost${url}`, {
    method: options.method ?? 'POST',
    headers: {
      origin: 'http://localhost', 'content-type': 'application/json',
      cookie: cookie(options.session === undefined ? state.session : options.session),
      'idempotency-key': options.key ?? randomUUID(), ...options.headers,
    },
    body: options.method === 'GET' ? undefined : options.raw ?? JSON.stringify(options.body ?? {}),
  });
  const result = async (response) => ({ status: response.status, body: await response.json(), headers: response.headers });
  state.post = async (input, options = {}) => result(await creation.POST(request('/api/orders', { ...options, body: input })));
  state.get = async (reference, options = {}) => result(await confirmation.GET(
    request('/api/orders/' + reference, { ...options, method: 'GET' }), { params: Promise.resolve({ reference }) },
  ));
  state.bootstrap = async (options = {}) => result(await bootstrap.POST(request('/api/checkout/session', options)));
  state.input = async (method = 'DELIVERY') => {
    const selection = method === 'PICKUP' ? { method } : deliveryRequest().fulfillment;
    const payload = { ...deliveryRequest(), fulfillment: selection };
    const quoted = await state.send(payload);
    assert.equal(quoted.status, 200);
    return {
      ...payload, acknowledgment: quoted.body.quotation.acknowledgment.token,
      customer: { firstName: ' Ahmad ', lastName: ' Ali ', email: 'AHMAD@example.com', mobile: '0791234567' },
      emailOrderSummary: true,
      ...(method === 'DELIVERY' ? { deliveryAddress: { streetAddress: 'Example Street', building: '12' } } : {}),
      notes: ' Please call on arrival. ',
    };
  };
  return state;
}
