import assert from 'node:assert/strict';
import { NextRequest } from 'next/server.js';
import Order from '../../models/Order.ts';
import { ADMIN_COOKIE, adminSessionToken } from '../../lib/admin-auth.ts';
import { guestOrderFixture } from './guest-order-fixture.mjs';
import { adminIdentity, adminUserFixture } from './admin-user-fixture.mjs';
import { matchesAdminFilter, sortRecords } from './admin-list-fixture.mjs';

export async function adminOrderFixture(t) {
  const state = await guestOrderFixture(t);
  adminUserFixture(t);
  const collection = await import('../../app/api/admin/orders/route.ts');
  const entry = await import('../../app/api/admin/orders/[reference]/route.ts');
  state.updates = [];
  state.listQueries = [];
  t.mock.method(Order, 'countDocuments', filter => ({ readConcern: async level => {
    assert.equal(level, 'majority');
    return [...state.orders.values()].filter(record => matchesAdminFilter(record, filter)).length;
  } }));
  t.mock.method(Order, 'find', (filter) => {
    const query = { filter, skip: 0, limit: 0, sort: {} };
    state.listQueries.push(query);
    return {
    select(projection) {
      assert.doesNotMatch(projection, /email|mobile|guestSession|idempotency|notes/);
      return this;
    },
    sort(sort) { query.sort = sort; return this; },
    skip(skip) { query.skip = skip; return this; },
    limit(limit) { query.limit = limit; return this; },
    async readConcern(level) {
      assert.equal(level, 'majority');
      return sortRecords([...state.orders.values()].filter(record => matchesAdminFilter(record, filter)), query.sort)
        .slice(query.skip, query.skip + query.limit).map(record => Order.hydrate(record));
    },
    };
  });
  // Execute Mongoose casting, validation, timestamps and immutability hooks before an atomic mocked storage update.
  t.mock.method(Order.collection, 'findOneAndUpdate', async (filter, update, options) => {
    assert.equal(options.returnDocument, 'after');
    assert.equal(options.writeConcern.w, 'majority');
    assert.equal(options.upsert, undefined);
    assert.deepEqual(Object.keys(update.$set).sort(),
      ('fulfillmentStatus' in update.$set ? ['fulfillmentStatus', 'orderStatus', 'updatedAt'] : ['orderStatus', 'updatedAt']));
    assert.deepEqual(update.$inc, { __v: 1 });
    const record = [...state.orders.values()].find((value) => value._id === filter._id.toString());
    if (!record || !['__v', 'orderStatus', 'paymentStatus', 'fulfillmentStatus']
      .every((key) => (record[key] ?? (key === '__v' ? 0 : undefined)) === filter[key])) return null;
    Object.assign(record, update.$set);
    record.__v = (record.__v ?? 0) + 1;
    record.statusHistory.push(update.$push.statusHistory.toObject());
    state.updates.push({ filter, update });
    return structuredClone(record);
  });
  state.create = async (method = 'DELIVERY') => {
    state.limits.clear(); // Seeding independent fixture orders, not testing the public submission limiter here.
    const result = await state.post(await state.input(method));
    assert.equal(result.status, 201);
    return result.body.order;
  };
  state.admin = async (method, reference, body, options = {}) => {
    const request = new NextRequest('http://localhost/api/admin/orders' + (reference ? `/${reference}` : '')
      + (options.query ? `?${new URLSearchParams(options.query)}` : ''), {
      method,
      headers: { cookie: options.authenticated === false ? '' : `${ADMIN_COOKIE}=${await adminSessionToken(adminIdentity)}`,
        origin: 'http://localhost', 'content-type': 'application/json', ...options.headers },
      ...(method === 'GET' ? {} : { body: options.raw ?? JSON.stringify(body) }),
    });
    const response = await (reference ? entry[method](request, { params: Promise.resolve({ reference }) }) : collection[method](request));
    return { status: response.status, headers: response.headers, body: await response.json() };
  };
  return state;
}
