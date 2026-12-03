import assert from 'node:assert/strict';
import test from 'node:test';
import { adminOrderFixture } from './helpers/admin-order-fixture.mjs';
import { adminOrderActions, orderActionTarget } from '../data/admin-order.ts';
import { orderStatuses } from '../data/order.ts';

test('order lists paginate in MongoDB, count filtered totals, clamp pages and cap page sizes', async (t) => {
  const f = await adminOrderFixture(t);
  const saved = await f.create();
  const template = structuredClone(f.orders.get(saved.reference));
  f.orders.clear();
  for (let i = 0; i < 61; i++) {
    const record = structuredClone(template);
    record._id = i.toString(16).padStart(24, '0');
    record.reference = `CS-20261129-${i.toString(16).toUpperCase().padStart(12, '0')}`;
    record.createdAt = new Date(Date.UTC(2026, 10, 29, 0, i));
    record.orderStatus = i % 2 ? 'CONFIRMED' : 'PENDING';
    record.paymentStatus = i % 2 ? 'PAID' : 'UNPAID';
    record.snapshot.quotation.fulfillment.method = i % 2 ? 'PICKUP' : 'DELIVERY';
    record.snapshot.customer.firstName = i === 60 ? 'Name.*' : 'Ahmad';
    record.snapshot.customer.lastName = 'Ali';
    record.snapshot.quotation.finalPayableTotalFils = i * 100;
    f.orders.set(record.reference, record);
  }
  const get = query => f.admin('GET', undefined, undefined, { query });
  const first = (await get({})).body;
  assert.equal(first.items.length, 10);
  assert.equal(first.total, 61);
  assert.equal(first.pageCount, 7);
  const second = (await get({ page: '2' })).body;
  assert.equal(second.page, 2);
  assert.equal(second.items.length, 10);
  assert.equal(new Set([...first.items, ...second.items].map(item => item.reference)).size, 20);
  assert.deepEqual({ skip: f.listQueries.at(-1).skip, limit: f.listQueries.at(-1).limit }, { skip: 10, limit: 10 });
  const capped = (await get({ pageSize: '1000' })).body;
  assert.equal(capped.items.length, 50);
  assert.equal(f.listQueries.at(-1).limit, 50);
  const last = (await get({ page: '999' })).body;
  assert.equal(last.page, 7);
  assert.equal(last.items.length, 1);
  const filtered = (await get({ search: 'ahmad ali', orderStatus: 'CONFIRMED', paymentStatus: 'PAID', method: 'PICKUP', pageSize: '7' })).body;
  assert.equal(filtered.total, 30);
  assert.equal(filtered.pageCount, 5);
  assert.equal(filtered.items.length, 7);
  assert.ok(filtered.items.every(item => item.orderStatus === 'CONFIRMED' && item.method === 'PICKUP'));
  assert.equal((await get({ search: '.*' })).body.total, 1);
  assert.equal((await get({ search: first.items[0].reference })).body.total, 1);
  const none = (await get({ search: 'not found', page: '99' })).body;
  assert.deepEqual(none, { items: [], total: 0, page: 1, pageCount: 0 });
  const sorted = (await get({ sortBy: 'totalFils', sortDirection: 'asc' })).body;
  assert.equal(sorted.items[0].totalFils, 0);
  for (const query of [{ page: '0' }, { page: '-1' }, { page: '1.5' }, { pageSize: '0' },
    { orderStatus: 'ROOT' }, { paymentStatus: 'ROOT' }, { method: 'ROOT' }, { sortBy: '$where' }, { search: 'x'.repeat(201) }]) {
    assert.equal((await get(query)).status, 400, JSON.stringify(query));
  }
});

test('admin endpoints authorize before database lookup and protect mutations from cross-origin requests', async (t) => {
  const f = await adminOrderFixture(t);
  const order = await f.create();
  for (const [method, reference, body] of [
    ['GET'], ['GET', order.reference], ['PATCH', order.reference, { action: 'ACCEPT', revision: 0 }],
  ]) {
    const result = await f.admin(method, reference, body, { authenticated: false });
    assert.equal(result.status, 401);
    assert.equal(result.body.order, undefined);
    assert.match(result.headers.get('cache-control'), /private, no-store/);
  }
  for (const headers of [{ origin: 'https://attacker.example' }, { 'sec-fetch-site': 'cross-site' }]) {
    assert.equal((await f.admin('PATCH', order.reference, { action: 'ACCEPT', revision: 0 }, { headers })).status, 403);
  }
  assert.equal(f.updates.length, 0);
});

test('list is newest-first with minimal customer data; details preserve delivery/pickup snapshots and history', async (t) => {
  const f = await adminOrderFixture(t);
  const delivery = await f.create();
  const pickup = await f.create('PICKUP');
  f.orders.get(delivery.reference).createdAt = new Date('2026-11-25T10:00:00Z');
  f.orders.get(pickup.reference).createdAt = new Date('2026-11-26T10:00:00Z');
  f.product.available_options.small = 999999;
  f.cities.get('amman').feeFils = 9999;
  const list = await f.admin('GET');
  assert.equal(list.status, 200);
  assert.deepEqual(list.body.items.map((order) => order.reference), [pickup.reference, delivery.reference]);
  assert.deepEqual(Object.keys(list.body.items[0].customer).sort(), ['firstName', 'lastName']);
  assert.deepEqual({ ...list.body, items: [] }, { items: [], total: 2, page: 1, pageCount: 1 });
  for (const saved of [delivery, pickup]) {
    const details = await f.admin('GET', saved.reference);
    assert.equal(details.status, 200);
    assert.deepEqual(details.body.order.snapshot, saved.snapshot);
    assert.equal(details.body.order.revision, 0);
    assert.equal(details.body.order.statusHistory[0].actor, 'SYSTEM');
    for (const privateKey of ['guestSessionHash', 'requestHash', 'idempotencyKeyHash']) {
      assert.equal(details.body.order[privateKey], undefined);
      assert.equal(list.body.items[0][privateKey], undefined);
    }
  }
  assert.equal((await f.admin('GET', 'bad-reference')).status, 404);
  assert.equal((await f.admin('GET', 'CS-20260101-000000000000')).status, 404);
});

test('all allowed status transitions append history atomically without changing snapshot, payment or fulfillment', async (t) => {
  const f = await adminOrderFixture(t);
  for (const [status, action, target] of [
    ['PENDING', 'ACCEPT', 'CONFIRMED'], ['PENDING', 'CANCEL', 'CANCELLED'],
    ['CONFIRMED', 'CANCEL', 'CANCELLED'], ['CONFIRMED', 'OUT_FOR_DELIVERY', 'SHIPPED'],
    ['SHIPPED', 'COMPLETE', 'COMPLETED'],
  ]) {
    const saved = await f.create();
    const record = f.orders.get(saved.reference);
    record.orderStatus = status;
    record.paymentStatus = action === 'CANCEL' ? 'PAID' : 'UNPAID';
    const expectedPayment = record.paymentStatus;
    const result = await f.admin('PATCH', saved.reference, { action, revision: 0 });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    const updated = result.body.order;
    assert.equal(updated.orderStatus, target);
    assert.equal(updated.paymentStatus, expectedPayment);
    assert.equal(updated.fulfillmentStatus, action === 'OUT_FOR_DELIVERY' ? 'OUT_FOR_DELIVERY' : 'UNFULFILLED');
    assert.equal(updated.revision, 1);
    assert.deepEqual(updated.snapshot, saved.snapshot);
    assert.equal(updated.statusHistory.length, 2);
    assert.equal(updated.statusHistory[1].actor, 'ADMIN');
    assert.equal(updated.statusHistory[1].orderStatus, target);
    assert.equal(updated.statusHistory[1].paymentStatus, expectedPayment);
    assert.equal((await f.admin('PATCH', saved.reference, { action, revision: 0 })).status, 409);
    assert.equal(f.orders.get(saved.reference).statusHistory.length, 2);
  }
});

test('invalid transitions and completed/cancelled orders reject every forbidden action', async (t) => {
  const f = await adminOrderFixture(t);
  const saved = await f.create();
  for (const status of orderStatuses) for (const action of adminOrderActions) {
    if (orderActionTarget(status, action)) continue;
    f.orders.get(saved.reference).orderStatus = status;
    const response = await f.admin('PATCH', saved.reference, { action, revision: 0 });
    assert.equal(response.status, 409);
    assert.equal(response.body.code, 'invalidTransition');
  }
  assert.equal(f.updates.length, 0);
});

test('pickup orders complete from confirmed without a shipped transition', async (t) => {
  const f = await adminOrderFixture(t);
  const saved = await f.create('PICKUP');
  const record = f.orders.get(saved.reference);
  record.orderStatus = 'CONFIRMED';
  assert.equal((await f.admin('PATCH', saved.reference, { action: 'OUT_FOR_DELIVERY', revision: 0 })).status, 409);
  const result = await f.admin('PATCH', saved.reference, { action: 'COMPLETE', revision: 0 });
  assert.equal(result.status, 200);
  assert.equal(result.body.order.orderStatus, 'COMPLETED');
  assert.equal(result.body.order.paymentStatus, 'UNPAID');
  assert.equal(result.body.order.fulfillmentStatus, 'UNFULFILLED');
});

test('concurrent accept/cancel and repeated completions allow exactly one write per revision', async (t) => {
  const f = await adminOrderFixture(t);
  for (const actions of [['ACCEPT', 'CANCEL'], ['COMPLETE', 'COMPLETE']]) {
    const saved = await f.create();
    const record = f.orders.get(saved.reference);
    if (actions[0] === 'COMPLETE') record.orderStatus = 'SHIPPED';
    const results = await Promise.all(actions.map((action) => f.admin('PATCH', saved.reference, { action, revision: 0 })));
    assert.deepEqual(results.map((result) => result.status).sort(), [200, 409]);
    assert.equal(record.statusHistory.length, 2);
    assert.equal(record.__v, 1);
    assert.equal(record.paymentStatus, 'UNPAID');
  }
});

test('strict validation rejects forged snapshot/payment fields, malformed and oversized mutation requests', async (t) => {
  const f = await adminOrderFixture(t);
  const saved = await f.create();
  for (const body of [
    { action: 'COMPLETE' }, { action: 'ACCEPT', revision: -1 }, { action: 'ACCEPT', revision: 0.1 },
    { action: 'PAY', revision: 0 }, { action: 'ACCEPT', revision: 0, paymentStatus: 'PAID' },
    { action: 'ACCEPT', revision: 0, snapshot: {} }, { action: 'ACCEPT', revision: '0' },
  ]) assert.equal((await f.admin('PATCH', saved.reference, body)).status, 400);
  assert.equal((await f.admin('PATCH', saved.reference, {}, { raw: '{' })).status, 400);
  assert.equal((await f.admin('PATCH', saved.reference, {}, { raw: 'x'.repeat(1025) })).status, 413);
  assert.equal((await f.admin('PATCH', saved.reference, {}, { headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await f.admin('PATCH', saved.reference, { action: 'ACCEPT', revision: 5 })).body.code, 'conflict');
  assert.equal(f.updates.length, 0);
});
