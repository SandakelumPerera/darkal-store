import assert from 'node:assert/strict';
import test from 'node:test';
import Order from '../models/Order.ts';
import GuestRateLimit from '../models/GuestRateLimit.ts';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';

test('Order declares unique identities, immutable snapshots and separate status indexes', () => {
  const indexes = Order.schema.indexes();
  assert.ok(indexes.some(([keys, options]) => keys.reference === 1 && options.unique));
  assert.ok(indexes.some(([keys, options]) => keys.guestSessionHash === 1 && keys.idempotencyKeyHash === 1 && options.unique));
  assert.ok(indexes.some(([keys]) => keys.orderStatus === 1 && keys.createdAt === -1));
  assert.ok(indexes.some(([keys]) => keys.paymentStatus === 1 && keys.createdAt === -1));
  assert.equal(Order.schema.path('snapshot').options.immutable, true);
  assert.ok(GuestRateLimit.schema.indexes().some(([keys, options]) => keys.expiresAt === 1 && options.expireAfterSeconds === 0));
});

test('persisted snapshot changes are rejected; payment, fulfillment and order states remain independent', async (t) => {
  const state = await guestOrderFixture(t);
  const result = await state.post(await state.input());
  const persisted = state.orders.get(result.body.order.reference);
  const entry = Order.hydrate(structuredClone(persisted));
  entry.snapshot.quotation.finalPayableTotalFils = 1;
  entry.markModified('snapshot');
  await assert.rejects(entry.validate(), /immutable/);
  const statusOnly = Order.hydrate(structuredClone(persisted));
  statusOnly.paymentStatus = 'PAID';
  await statusOnly.validate();
  assert.equal(statusOnly.orderStatus, 'PENDING');
  assert.equal(statusOnly.fulfillmentStatus, 'UNFULFILLED');
  const invalid = new Order({ ...persisted, paymentMethod: 'CARD' });
  await assert.rejects(invalid.validate());
});

test('query updates cannot overwrite snapshots, identifiers, or replace an order', async () => {
  await assert.rejects(Order.updateOne({}, { $set: { 'snapshot.notes': 'changed' } }), /immutable/);
  await assert.rejects(Order.findOneAndUpdate({}, { $unset: { snapshot: 1 } }), /immutable/);
  await assert.rejects(Order.updateMany({}, { $rename: { orderStatus: 'snapshot.orderStatus' } }), /immutable/);
  await assert.rejects(Order.replaceOne({}, {}), /replacement/);
});
