import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server.js';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';

test('order writes require same-origin JSON, guest cookies and a UUID idempotency key', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  for (const [options, status] of [
    [{ headers: { origin: 'https://attacker.example' } }, 403],
    [{ headers: { origin: 'http://localhost', 'sec-fetch-site': 'cross-site' } }, 403],
    [{ headers: { 'content-type': 'text/plain' } }, 415],
    [{ session: null }, 401],
    [{ headers: { 'idempotency-key': '' } }, 400],
  ]) assert.equal((await state.post(input, options)).status, status);
  assert.equal(state.orders.size, 0);
});

test('malformed/oversized bodies, invalid customers and browser prices never reach persistence', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  assert.equal((await state.post(input, { raw: '{' })).status, 400);
  assert.equal((await state.post(input, { raw: 'x'.repeat(32769), headers: { 'content-length': '1' } })).status, 413);
  for (const changes of [
    { customer: { ...input.customer, mobile: '+12025550123' } },
    { customer: { ...input.customer, email: 'person@mailinator.com' } },
    { finalPayableTotalFils: 1 }, { deliveryFeeFils: 0 }, { notes: 'x'.repeat(2001) },
  ]) assert.equal((await state.post({ ...input, ...changes })).status, 400);
  assert.equal(state.orders.size, 0);
});

test('persistent request limits count invalid attempts and return Retry-After across submissions', async (t) => {
  const state = await guestOrderFixture(t);
  const input = { ...await state.input(), finalPayableTotalFils: 1 };
  for (let attempt = 0; attempt < 10; attempt++) assert.equal((await state.post(input)).status, 400);
  const limited = await state.post(input);
  assert.equal(limited.status, 429);
  assert.equal(limited.body.code, 'rateLimited');
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(state.orders.size, 0);
});

test('atomic counters admit only the configured number of concurrent attempts', async (t) => {
  await guestOrderFixture(t);
  const { consumeGuestLimit } = await import('../lib/guest-order-rate-limit.ts');
  const results = await Promise.allSettled(Array.from({ length: 12 }, () => consumeGuestLimit('test', 'same', 3, 60000)));
  assert.equal(results.filter((result) => result.status === 'fulfilled').length, 3);
  assert.ok(results.filter((result) => result.status === 'rejected').every((result) => result.reason.status === 429));
});

test('contact limits prevent bypassing submission limits with new idempotency keys', async (t) => {
  const state = await guestOrderFixture(t);
  const input = await state.input();
  for (let index = 0; index < 3; index++) assert.equal((await state.post(input)).status, 201);
  assert.equal((await state.post(input)).status, 429);
  assert.equal(state.orders.size, 3);
});

test('forwarded client addresses are ignored unless a deployment-controlled header is configured', async (t) => {
  const state = await guestOrderFixture(t);
  const { guestNetworkIdentity } = await import('../lib/guest-order-rate-limit.ts');
  const req = new NextRequest('http://localhost/api/orders', { headers: { 'x-forwarded-for': '1.2.3.4' } });
  assert.equal(guestNetworkIdentity(req), 'global');
  process.env.ORDER_TRUSTED_IP_HEADER = 'x-ingress-client-ip';
  assert.throws(() => guestNetworkIdentity(req), (error) => error.status === 503);
  const trusted = new NextRequest('http://localhost/api/orders', { headers: { 'x-ingress-client-ip': '1.2.3.4' } });
  assert.equal(guestNetworkIdentity(trusted), '1.2.3.4');
  assert.equal((await state.post(await state.input())).status, 503);
});
