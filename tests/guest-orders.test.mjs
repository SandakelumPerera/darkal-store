import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';
import { ammanId } from './helpers/cart-delivery-fixture.mjs';
import { guestCheckoutCookie, issueGuestSession } from '../lib/guest-checkout-security.ts';

test('delivery orders store normalized customer, COD statuses, immutable price/item snapshots and history', async (t) => {
  const state = await guestOrderFixture(t);
  const result = await state.post(await state.input());
  assert.equal(result.status, 201);
  assert.equal(result.headers.get('cache-control'), 'private, no-store');
  const order = result.body.order;
  assert.match(order.reference, /^CS-\d{8}-[A-F0-9]{12}$/);
  assert.equal(order.orderStatus, 'PENDING');
  assert.equal(order.paymentStatus, 'UNPAID');
  assert.equal(order.fulfillmentStatus, 'UNFULFILLED');
  assert.equal(order.paymentMethod, 'COD');
  assert.equal(order.currency, 'JOD');
  assert.equal(order.snapshot.customer.mobile, '+962791234567');
  assert.equal(order.snapshot.customer.email, 'ahmad@example.com');
  assert.equal(order.snapshot.notes, 'Please call on arrival.');
  assert.equal(order.snapshot.quotation.items.length, 2);
  assert.equal(order.snapshot.quotation.finalPayableTotalFils, 6004);
  assert.equal(order.snapshot.quotation.fulfillment.city.identifier, ammanId);
  assert.equal(order.snapshot.deliveryAddress.building, '12');
  assert.equal(state.orders.get(order.reference).statusHistory[0].actor, 'SYSTEM');
  assert.doesNotMatch(JSON.stringify(result.body), /guestSessionHash|idempotencyKeyHash|requestHash|acknowledgment|__v/);
  state.product.available_options.small = 100000;
  state.cities.get('amman').feeFils = 9999;
  state.product.name.en = 'Renamed';
  assert.deepEqual((await state.get(order.reference)).body.order, order);
});

test('pickup snapshots the sole configured location, has no delivery address and charges zero delivery', async (t) => {
  const state = await guestOrderFixture(t);
  const result = await state.post(await state.input('PICKUP'));
  assert.equal(result.status, 201);
  const quote = result.body.order.snapshot.quotation;
  assert.deepEqual(quote.fulfillment.pickupLocation, state.settings.pickupLocation);
  assert.equal(quote.fulfillment.deliveryFeeFils, 0);
  assert.equal(quote.finalPayableTotalFils, 4503);
  assert.equal(result.body.order.snapshot.deliveryAddress, undefined);
  state.settings.pickupLocation.address.en = 'Moved store';
  assert.equal((await state.get(result.body.order.reference)).body.order.snapshot.quotation.fulfillment.pickupLocation.address.en, 'Amman');
});

test('changed pickup location requires confirmation of its current server-configured snapshot', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input('PICKUP');
  state.settings.pickupLocation.address.en = 'Moved store';
  const result = await state.post(input);
  assert.equal(result.status, 409);
  assert.equal(result.body.requiresConfirmation, true);
  assert.equal(result.body.quotation.fulfillment.pickupLocation.address.en, 'Moved store');
  assert.equal(state.orders.size, 0);
  const confirmed = await state.post({ ...input, acknowledgment: result.body.quotation.acknowledgment.token });
  assert.equal(confirmed.status, 201);
});

test('changed fees/prices and expired acknowledgments return fresh quotes for confirmation without creating orders', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  const key = randomUUID();
  state.cities.get('amman').feeFils += 500;
  const changed = await state.post(input, { key });
  assert.equal(changed.status, 409);
  assert.equal(changed.body.code, 'quoteChanged');
  assert.equal(changed.body.requiresConfirmation, true);
  assert.equal(changed.body.quotation.finalPayableTotalFils, 6504);
  assert.equal(state.orders.size, 0);
  const confirmed = await state.post({ ...input, acknowledgment: changed.body.quotation.acknowledgment.token }, { key });
  assert.equal(confirmed.status, 201);
  const second = await state.input();
  state.product.available_options.small += 1000;
  const productChanged = await state.post(second);
  assert.equal(productChanged.status, 409);
  assert.ok(productChanged.body.quotation.acknowledgment.token);
  const expiring = await state.input();
  const claims = JSON.parse(Buffer.from(expiring.acknowledgment.split('.')[0], 'base64url').toString());
  t.mock.method(Date, 'now', () => claims.expiresAt);
  assert.equal((await state.post(expiring)).body.requiresConfirmation, true);
});

test('expired offers, coupon errors, disabled fulfillment and tampering never create an order', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  state.offer.expiresAt = new Date(Date.now() - 1);
  assert.equal((await state.post(input)).body.code, 'offerExpired');
  state.offer.expiresAt = new Date(Date.now() + 3600000);
  state.code.isActive = false;
  assert.equal((await state.post(input)).body.code, 'codeDisabled');
  state.code.isActive = true;
  state.code.expiresAt = new Date(Date.now() - 1);
  assert.equal((await state.post(input)).body.code, 'codeExpired');
  state.code.expiresAt = new Date(Date.now() + 3600000);
  state.cities.get('amman').isActive = false;
  assert.equal((await state.post(input)).body.code, 'cityUnavailable');
  const pickup = await state.input('PICKUP');
  state.settings.pickupEnabled = false;
  assert.equal((await state.post(pickup)).body.code, 'pickupDisabled');
  assert.equal((await state.post({ ...input, acknowledgment: 'fake' })).body.code, 'quoteAcknowledgmentInvalid');
  assert.equal(state.orders.size, 0);
});

test('session bootstrap sets an HttpOnly cookie and reuses it; confirmation requires the owning session', async (t) => {
  const state = await guestOrderFixture(t);
  const boot = await state.bootstrap({ session: null });
  assert.equal(boot.status, 200);
  assert.match(boot.headers.get('set-cookie'), new RegExp(guestCheckoutCookie));
  assert.match(boot.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(boot.headers.get('set-cookie'), /SameSite=strict/i);
  assert.equal((await state.bootstrap()).headers.get('set-cookie'), null);
  const result = await state.post(await state.input());
  const reference = result.body.order.reference;
  assert.equal((await state.get(reference, { session: null })).status, 401);
  assert.equal((await state.get(reference, { session: issueGuestSession() })).status, 404);
  assert.equal((await state.get('CS-20000101-AAAAAAAAAAAA')).status, 404);
  const forged = { token: state.session.token.slice(0, -1) + (state.session.token.endsWith('0') ? '1' : '0') };
  assert.equal((await state.get(reference, { session: forged })).status, 401);
});
