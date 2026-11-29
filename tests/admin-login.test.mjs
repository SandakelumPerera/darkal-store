import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server.js';
import GuestRateLimit from '../models/GuestRateLimit.ts';
import { guestHash } from '../lib/guest-checkout-security.ts';
import { adminUserFixture } from './helpers/admin-user-fixture.mjs';

async function fixture(t) {
  for (const [key, value] of Object.entries({
    NODE_ENV: 'production', ADMIN_USERNAME: 'owner', ADMIN_PASSWORD: 'private-password',
    ADMIN_SESSION_SECRET: 'admin-test-secret-with-at-least-32-bytes',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/admin_login_test',
    GUEST_CHECKOUT_SECRET: 'guest-test-secret-with-at-least-32-bytes', ORDER_TRUSTED_IP_HEADER: 'x-real-ip',
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  t.mock.method(mongoose, 'connect', async () => mongoose);
  const users = adminUserFixture(t, { empty: true });
  t.mock.method(GuestRateLimit, 'init', async () => GuestRateLimit);
  const counts = new Map();
  const limit = t.mock.method(GuestRateLimit, 'findOneAndUpdate', async ({ _id }) => {
    const count = (counts.get(_id) ?? 0) + 1;
    counts.set(_id, count);
    return { count };
  });
  const auth = await import('../lib/admin-auth.ts');
  const { POST, DELETE } = await import('../app/api/admin/login/route.ts');
  const post = (body = { username: 'owner', password: 'private-password' }, options = {}) => POST(new NextRequest('https://store.example/api/admin/login', {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': '192.0.2.1', ...options.headers },
    body: options.raw ?? JSON.stringify(body),
  }));
  return { post, DELETE, auth, limit, users };
}

test('login issues and logout clears the secure eight-hour production host cookie', async (t) => {
  const { post, DELETE, auth } = await fixture(t);
  const response = await post();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { authenticated: true });
  const cookie = response.cookies.get('__Host-chat_spices_admin');
  assert.equal(auth.ADMIN_COOKIE, '__Host-chat_spices_admin');
  assert.ok(cookie);
  const header = response.headers.get('set-cookie');
  for (const pattern of [/HttpOnly/i, /Secure/i, /SameSite=strict/i, /Path=\//, /Max-Age=28800/]) assert.match(header, pattern);
  assert.doesNotMatch(header, /Domain=/i);
  assert.equal(await auth.isAdminRequest(new NextRequest('https://store.example', { headers: { cookie: `${cookie.name}=${cookie.value}` } })), true);
  const logout = await DELETE();
  assert.equal(logout.cookies.get(auth.ADMIN_COOKIE).value, '');
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
  assert.match(logout.headers.get('set-cookie'), /Secure/i);
});

test('login counts invalid credentials and malformed bodies and returns Retry-After at its network limit', async (t) => {
  const { post, limit } = await fixture(t);
  const now = 1800000000000;
  t.mock.method(Date, 'now', () => now);
  assert.equal((await post({}, { raw: '{' })).status, 400);
  assert.equal((await post(null)).status, 401);
  for (let i = 0; i < 8; i++) assert.equal((await post({ username: 'owner', password: 'wrong' })).status, 401);
  const response = await post();
  assert.equal(response.status, 429);
  assert.equal(Number(response.headers.get('retry-after')), Math.ceil((Math.floor(now / 900000) * 900000 + 900000 - now) / 1000));
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(limit.mock.calls[0].arguments[0]._id, guestHash('rate', `admin-login-network:192.0.2.1:${Math.floor(now / 900000) * 900000}`));
  // An untrusted forwarded header cannot bypass the network budget.
  assert.equal((await post(undefined, { headers: { 'x-forwarded-for': '192.0.2.2' } })).status, 429);
  assert.equal((await post(undefined, { headers: { 'x-real-ip': '192.0.2.2' } })).status, 200);
});

test('login fails closed for production configuration, unavailable limiter and invalid trusted identity', async (t) => {
  const { post, limit } = await fixture(t);
  for (const key of ['ADMIN_USERNAME', 'ADMIN_PASSWORD', 'ADMIN_SESSION_SECRET']) {
    const value = process.env[key];
    delete process.env[key];
    const response = await post();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('set-cookie'), null);
    process.env[key] = value;
  }
  assert.equal((await post(undefined, { headers: { 'x-real-ip': 'invalid' } })).status, 503);
  limit.mock.mockImplementation(async () => { throw new Error('private storage details'); });
  const response = await post();
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('set-cookie'), null);
  assert.doesNotMatch(await response.text(), /private storage/);
});

test('login shares a global budget when no trusted IP header is configured', async (t) => {
  const { post } = await fixture(t);
  delete process.env.ORDER_TRUSTED_IP_HEADER;
  for (let i = 0; i < 10; i++) assert.equal((await post({}, { headers: { 'x-real-ip': `192.0.2.${i + 1}` } })).status, 401);
  assert.equal((await post()).status, 429);
});
