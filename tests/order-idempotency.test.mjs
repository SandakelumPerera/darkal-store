import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';

test('persistent idempotency replays the original order despite expired quotes and changed catalog data', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  const key = randomUUID();
  const first = await state.post(input, { key });
  assert.equal(first.status, 201);
  state.product.available_options.small *= 2;
  state.offer.isActive = false;
  const claims = JSON.parse(Buffer.from(input.acknowledgment.split('.')[0], 'base64url').toString());
  t.mock.method(Date, 'now', () => claims.expiresAt);
  const replay = await state.post(input, { key });
  assert.equal(replay.status, 200);
  assert.equal(replay.body.replayed, true);
  assert.deepEqual(replay.body.order, first.body.order);
  assert.equal(state.orders.size, 1);
  assert.equal(state.saveCount, 1);
  assert.equal((await state.post({ ...input, notes: 'Different intent' }, { key })).body.code, 'idempotencyConflict');
});

test('concurrent identical submissions commit one order and return the same reference', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  const key = randomUUID();
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  let arrivals = 0;
  state.beforeSave = async () => {
    if (++arrivals === 2) release();
    await waiting;
  };
  const responses = await Promise.all([state.post(input, { key }), state.post(input, { key })]);
  assert.deepEqual(responses.map((entry) => entry.status).sort(), [200, 201]);
  assert.equal(new Set(responses.map((entry) => entry.body.order.reference)).size, 1);
  assert.equal(state.orders.size, 1);
  assert.equal(state.saveCount, 1);
});

test('order-reference collisions retry safely and idempotency keys cannot be reused for different customers', async (t) => {
  const state = await guestOrderFixture(t);
  state.failReferenceOnce = true;
  const input = await state.input();
  const key = randomUUID();
  assert.equal((await state.post(input, { key })).status, 201);
  assert.equal(state.orders.size, 1);
  const conflict = await state.post({ ...input, customer: { ...input.customer, firstName: 'Other' } }, { key });
  assert.equal(conflict.status, 409);
  assert.equal(conflict.body.code, 'idempotencyConflict');
});

test('concurrent different commercial intents sharing a key cannot overwrite the winning order', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  const key = randomUUID();
  let release;
  const waiting = new Promise((resolve) => { release = resolve; });
  let arrivals = 0;
  state.beforeSave = async () => {
    if (++arrivals === 2) release();
    await waiting;
  };
  const responses = await Promise.all([state.post(input, { key }), state.post({ ...input, notes: 'Other intent' }, { key })]);
  assert.deepEqual(responses.map((result) => result.status).sort(), [201, 409]);
  assert.equal(responses.find((result) => result.status === 409).body.code, 'idempotencyConflict');
  assert.equal(state.orders.size, 1);
});
