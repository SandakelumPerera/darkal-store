import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { NextRequest } from 'next/server.js';
import { guestOrderFixture } from './helpers/guest-order-fixture.mjs';
import { guestCheckoutCookie, issueGuestSession } from '../lib/guest-checkout-security.ts';

test('submission recovery is private, validates keys and returns no-store safe snapshots', async (t) => {
  const f = await guestOrderFixture(t);
  const { GET } = await import('../app/api/orders/submissions/[key]/route.ts');
  const key = randomUUID();
  const created = await f.post(await f.input(), { key });
  assert.equal(created.status, 201);
  const get = (value, session = f.session) => GET(new NextRequest('http://localhost/api/orders/submissions/' + value, {
    headers: { cookie: session ? `${guestCheckoutCookie}=${session.token}` : '' },
  }), { params: Promise.resolve({ key: value }) });
  const owner = await get(key);
  assert.equal(owner.status, 200);
  assert.match(owner.headers.get('cache-control'), /no-store/);
  const body = await owner.json();
  assert.equal(body.order.reference, created.body.order.reference);
  assert.equal(body.order.guestSessionHash, undefined);
  assert.equal(body.order.idempotencyKeyHash, undefined);
  assert.equal((await get(key, issueGuestSession())).status, 404);
  assert.equal((await get(key, null)).status, 401);
  assert.equal((await get('not-a-uuid')).status, 404);
  assert.equal((await get(randomUUID())).status, 404);
  for (let i = 0; i < 61; i++) {
    const response = await get(key);
    if (i === 60) assert.equal(response.status, 429);
  }
  assert.equal(f.saveCount, 1);
});
