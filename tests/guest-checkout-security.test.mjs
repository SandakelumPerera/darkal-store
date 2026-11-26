import assert from 'node:assert/strict';
import test from 'node:test';
import GuestRateLimit from '../models/GuestRateLimit.ts';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';

test('expired guest cookies cannot access historical order confirmation details', async (t) => {
  const state = await guestOrderFixture(t);
  const created = await state.post(await state.input());
  const reference = created.body.order.reference;
  t.mock.method(Date, 'now', () => state.session.expiresAt);
  const response = await state.get(reference);
  assert.equal(response.status, 401);
  assert.equal(response.body.order, undefined);
});

test('checkout fails closed on missing signing configuration or unavailable admission storage', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  const secret = process.env.GUEST_CHECKOUT_SECRET;
  delete process.env.GUEST_CHECKOUT_SECRET;
  assert.equal((await state.bootstrap({ session: null })).status, 503);
  process.env.GUEST_CHECKOUT_SECRET = secret;
  t.mock.method(GuestRateLimit, 'findOneAndUpdate', async () => { throw new Error('private database credentials'); });
  const result = await state.post(input);
  assert.equal(result.status, 500);
  assert.doesNotMatch(JSON.stringify(result.body), /private database credentials/);
  assert.equal(state.orders.size, 0);
});
