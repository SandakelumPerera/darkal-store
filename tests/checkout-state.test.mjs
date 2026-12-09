import assert from 'node:assert/strict';
import test from 'node:test';
import { createCartStore, cartLineKey } from '../lib/cart-store.ts';
import { captureCartPurchase } from '../lib/cart-purchase.ts';
import { createCheckoutSubmission } from '../lib/checkout-submission.ts';
import { CheckoutRequestError } from '../lib/checkout-api.ts';
import { checkoutReceiptKey, newCheckoutReceipt, writeCheckoutReceipt } from '../lib/checkout-receipt.ts';
import { checkoutDefaults, checkoutFormSchema } from '../lib/checkout-validation.ts';

const id = '000000000000000000000001';
const reference = 'CS-20261127-ABCDEF123456';
const cityId = '000000000000000000000101';
const config = { cities: [{ identifier: cityId }], pickupEnabled: true };
function memory() {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key) };
}
async function fixture() {
  const storage = memory();
  const cart = createCartStore(memory());
  await cart.persist.rehydrate();
  cart.setState({ hydrated: true });
  cart.getState().addProduct(id, 'small', 2);
  const input = { items: structuredClone(cart.getState().items), acknowledgment: 'signed-token',
    customer: { firstName: 'Ahmad', lastName: 'Ali', email: 'test@example.com', mobile: '+962791234567' },
    fulfillment: { method: 'PICKUP' }, notes: '' };
  const order = { reference, snapshot: { quotation: { items: input.items } } };
  return { storage, cart, input, order };
}

test('checkout form normalizes Jordan mobile/email and strips delivery drafts for pickup', () => {
  const fields = checkoutDefaults(config);
  fields.customer = { firstName: ' Ahmad ', lastName: 'Ali', email: ' TEST@example.com ', mobile: '0791234567' };
  fields.method = 'PICKUP';
  fields.deliveryAddress.streetAddress = 'Unsubmitted draft';
  const parsed = checkoutFormSchema.parse(fields);
  assert.equal(parsed.customer.mobile, '+962791234567');
  assert.equal(parsed.customer.email, 'test@example.com');
  assert.equal(parsed.customer.firstName, 'Ahmad');
  assert.equal(parsed.deliveryAddress, undefined);
  assert.deepEqual(parsed.fulfillment, { method: 'PICKUP' });
  fields.method = 'DELIVERY';
  let invalid = checkoutFormSchema.safeParse(fields);
  assert.equal(invalid.success, false);
  assert.ok(invalid.error.issues.some((issue) => issue.path.join('.') === 'cityIdentifier'));
  fields.cityIdentifier = cityId;
  fields.deliveryAddress.building = '12';
  assert.equal(checkoutFormSchema.safeParse(fields).success, true);
});

test('checkout rejects invalid mobile, disposable email, empty names, oversized notes and addresses', () => {
  const valid = { ...checkoutDefaults(config), method: 'PICKUP',
    customer: { firstName: 'Ahmad', lastName: 'Ali', email: 'test@example.com', mobile: '+962791234567' } };
  for (const customer of [
    { mobile: '+14155552671' }, { mobile: '061234567' }, { email: 'me@mailinator.com' },
    { email: 'invalid' }, { firstName: '' }, { lastName: 'x'.repeat(81) },
  ]) assert.equal(checkoutFormSchema.safeParse({ ...valid, customer: { ...valid.customer, ...customer } }).success, false);
  assert.equal(checkoutFormSchema.safeParse({ ...valid, notes: 'x'.repeat(2001) }).success, false);
  assert.equal(checkoutFormSchema.safeParse({ ...valid, method: 'DELIVERY', cityIdentifier: cityId,
    deliveryAddress: { streetAddress: 'x'.repeat(301), building: '1', apartment: '', landmark: '' } }).success, false);
});

test('purchased-unit cleanup preserves additions, other items and changed coupon; repeated cleanup is harmless', async () => {
  const { cart } = await fixture();
  const purchase = captureCartPurchase(cart.getState());
  cart.getState().addProduct(id, 'small', 3);
  cart.getState().addBundle('000000000000000000000002');
  cart.getState().applyCode('NEW');
  cart.getState().completePurchase(purchase);
  assert.deepEqual(cart.getState().items.map((line) => line.quantity), [3, 1]);
  assert.equal(cart.getState().discountCode, 'NEW');
  cart.getState().completePurchase(purchase);
  assert.deepEqual(cart.getState().items.map((line) => line.quantity), [3, 1]);
});

test('cleanup respects decreases and remove-and-readd lineage, including after rehydration', async () => {
  for (const remove of [false, true]) {
    const storage = memory();
    const cart = createCartStore(storage);
    await cart.persist.rehydrate(); cart.setState({ hydrated: true });
    cart.getState().addProduct(id, 'small', 2);
    const purchase = captureCartPurchase(cart.getState());
    const key = cartLineKey(purchase.items[0]);
    if (remove) cart.getState().remove(key); else cart.getState().decrease(key);
    cart.getState().addProduct(id, 'small', 3);
    const restored = createCartStore(storage);
    await restored.persist.rehydrate(); restored.setState({ hydrated: true });
    restored.getState().completePurchase(purchase);
    assert.equal(restored.getState().items[0].quantity, 3);
  }
});

test('submission locks concurrent clicks and clears only purchased units after persisted success', async () => {
  const f = await fixture();
  let resolve, calls = 0;
  const coordinator = createCheckoutSubmission({ ...f, storage: () => f.storage, initialize: async () => {},
    recover: async () => null, place: async () => { calls++; return new Promise((done) => { resolve = done; }); } });
  await coordinator.initialize();
  const pending = coordinator.submit(f.input);
  await coordinator.submit(f.input);
  assert.equal(calls, 1);
  assert.equal(coordinator.state.getState().status, 'pending');
  f.cart.getState().addProduct(id, 'small', 1);
  resolve(f.order); await pending;
  assert.equal(coordinator.state.getState().status, 'success');
  assert.equal(f.cart.getState().items[0].quantity, 1);
  assert.equal(JSON.parse(f.storage.getItem(checkoutReceiptKey)).reference, reference);
});

test('lost responses retain selections and same key; recovery never re-places a persisted order', async () => {
  const f = await fixture();
  let persisted = null, calls = 0, key;
  const coordinator = createCheckoutSubmission({ ...f, storage: () => f.storage, initialize: async () => {},
    recover: async () => persisted, place: async (_, submittedKey) => {
      calls++; key = submittedKey; persisted = f.order; throw new TypeError('network lost');
    } });
  await coordinator.initialize(); await coordinator.submit(f.input);
  assert.equal(coordinator.state.getState().status, 'uncertain');
  assert.equal(f.cart.getState().items[0].quantity, 2);
  assert.equal(JSON.parse(f.storage.getItem(checkoutReceiptKey)).key, key);
  await coordinator.retry();
  assert.equal(calls, 1);
  assert.equal(coordinator.state.getState().status, 'success');
  assert.deepEqual(f.cart.getState().items, []);
});

test('reload recovers with original cookie/key and blocks on missing ownership instead of replacing session', async () => {
  const f = await fixture();
  writeCheckoutReceipt(f.storage, newCheckoutReceipt(captureCartPurchase(f.cart.getState())));
  let initialized = false;
  const coordinator = createCheckoutSubmission({ ...f, storage: () => f.storage,
    initialize: async () => { initialized = true; },
    recover: async () => { throw new CheckoutRequestError(401, { code: 'guestUnauthorized' }); } });
  await coordinator.initialize();
  assert.equal(initialized, false);
  assert.equal(coordinator.state.getState().status, 'blocked');
  assert.equal(f.cart.getState().items.length, 1);
});

test('stale quotation requires a fresh submission and preserves cart and idempotency key', async () => {
  const f = await fixture();
  const keys = [];
  const coordinator = createCheckoutSubmission({ ...f, storage: () => f.storage, initialize: async () => {},
    recover: async () => null, place: async (_, key) => {
      keys.push(key); throw new CheckoutRequestError(409, { code: 'quoteChanged' });
    } });
  await coordinator.initialize(); await coordinator.submit(f.input);
  assert.equal(coordinator.state.getState().status, 'ready');
  await coordinator.submit({ ...f.input, acknowledgment: 'fresh-token' });
  assert.equal(keys[0], keys[1]);
  assert.equal(f.cart.getState().items[0].quantity, 2);
});

test('unavailable tab storage fails closed before making an order request', async () => {
  const f = await fixture();
  let calls = 0;
  const coordinator = createCheckoutSubmission({ cart: f.cart, storage: () => { throw new Error('denied'); },
    place: async () => { calls++; return f.order; } });
  await coordinator.initialize(); await coordinator.submit(f.input);
  assert.equal(coordinator.state.getState().status, 'blocked');
  assert.equal(calls, 0);
});
