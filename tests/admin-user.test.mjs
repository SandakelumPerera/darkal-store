import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server.js';
import AdminUser from '../models/AdminUser.ts';
import GuestRateLimit from '../models/GuestRateLimit.ts';
import { hashAdminPassword, verifyAdminPassword } from '../lib/admin-password.ts';
import { ADMIN_COOKIE, adminSessionToken } from '../lib/admin-auth.ts';
import { adminIdentity, adminUserFixture, mockAdminDatabase } from './helpers/admin-user-fixture.mjs';

async function fixture(t, { empty = false } = {}) {
  for (const [key, value] of Object.entries({ NODE_ENV: 'production',
    ADMIN_USERNAME: ' InitialOwner ', ADMIN_PASSWORD: 'initial-owner-password',
    ADMIN_SESSION_SECRET: 'admin-session-secret-with-at-least-32-bytes',
    GUEST_CHECKOUT_SECRET: 'guest-secret-with-at-least-32-bytes',
    MONGODB_URI: 'mongodb://127.0.0.1:27017/admin_user_test', APP_ORIGIN: 'https://store.example',
  })) {
    const previous = process.env[key]; process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  mockAdminDatabase(t);
  const state = adminUserFixture(t, { empty, passwordHash: await hashAdminPassword('current-password') });
  const auth = await import('../lib/admin-user-auth.ts');
  t.mock.method(GuestRateLimit, 'init', async () => GuestRateLimit);
  t.mock.method(GuestRateLimit, 'findOneAndUpdate', async () => ({ count: 1 }));
  const route = await import('../app/api/admin/account/password/route.ts');
  const sessionRoute = await import('../app/api/admin/session/route.ts');
  const token = await adminSessionToken(adminIdentity);
  const request = (value = token, options = {}) => new NextRequest('https://store.example/api/admin/account/password', {
    method: 'POST', headers: { origin: 'https://store.example', 'content-type': 'application/json',
      cookie: `${ADMIN_COOKIE}=${value}`, ...options.headers },
    body: options.raw ?? JSON.stringify(options.body ?? { currentPassword: 'current-password', newPassword: 'replacement-password' }),
  });
  return { ...state, auth, token, request, post: (options = {}) => route.POST(request(options.token ?? token, options)), sessionRoute };
}

test('AdminUser schema normalizes usernames and restricts roles, versions and password projection', async () => {
  const user = new AdminUser({ username: ' OWNER ', passwordHash: 'hash', role: 'OWNER' });
  await user.validate();
  assert.equal(user.username, 'owner');
  assert.equal(user.tokenVersion, 0);
  assert.equal(user.isActive, true);
  assert.equal(user.lastLoginAt, null);
  assert.equal(AdminUser.schema.path('passwordHash').options.select, false);
  assert.ok(AdminUser.schema.indexes().some(([keys, options]) => keys.username === 1 && options.unique));
  for (const values of [{ role: 'ROOT' }, { tokenVersion: -1 }, { tokenVersion: 0.5 }, { username: '' }]) {
    await assert.rejects(new AdminUser({ username: 'staff', passwordHash: 'hash', role: 'STAFF', ...values }).validate());
  }
});

test('scrypt uses independent 16-byte random salts and rejects incorrect/malformed hashes', async () => {
  const first = await hashAdminPassword('strong password');
  const second = await hashAdminPassword('strong password');
  assert.match(first, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.notEqual(first, second);
  assert.equal(await verifyAdminPassword('strong password', first), true);
  assert.equal(await verifyAdminPassword('wrong', first), false);
  for (const hash of ['', 'plain-password', `${first}extra`, 'scrypt$bad$bad']) {
    assert.equal(await verifyAdminPassword('strong password', hash), false);
  }
  await assert.rejects(hashAdminPassword('x'.repeat(1025)));
});

test('concurrent empty-database bootstraps create one normalized OWNER with a hashed env password', async (t) => {
  const state = await fixture(t, { empty: true });
  await Promise.all(Array.from({ length: 5 }, () => state.auth.bootstrapAdminOwner()));
  assert.equal(state.records.size, 1);
  const owner = [...state.records.values()][0];
  assert.equal(owner.role, 'OWNER');
  assert.equal(owner.username, 'initialowner');
  assert.equal(await verifyAdminPassword('initial-owner-password', owner.passwordHash), true);
  assert.notEqual(owner.passwordHash, process.env.ADMIN_PASSWORD);
  const loggedIn = await state.auth.authenticateAdmin(' INITIALOWNER ', 'initial-owner-password');
  assert.equal(loggedIn._id.toString(), owner._id);
  assert.ok(state.records.get(owner._id).lastLoginAt instanceof Date);
});

test('empty production database requires bootstrap credentials; populated database never uses env passwords', async (t) => {
  const state = await fixture(t, { empty: true });
  for (const key of ['ADMIN_USERNAME', 'ADMIN_PASSWORD']) {
    const value = process.env[key]; delete process.env[key];
    await assert.rejects(state.auth.bootstrapAdminOwner(), /not configured/);
    assert.equal(state.records.size, 0);
    process.env[key] = value;
  }
  state.records.set(state.seed._id, { ...state.seed });
  delete process.env.ADMIN_USERNAME; delete process.env.ADMIN_PASSWORD;
  assert.ok(await state.auth.authenticateAdmin('OWNER', 'current-password'));
  assert.equal(await state.auth.authenticateAdmin('owner', 'initial-owner-password'), null);
  assert.equal(await state.auth.authenticateAdmin('admin', 'admin'), null);
  assert.equal(state.create.mock.callCount(), 0);
});

test('API session authorization rejects revoked, inactive and deleted accounts; storage failures fail closed', async (t) => {
  const state = await fixture(t);
  const check = async () => (await state.sessionRoute.GET(state.request())).json();
  assert.deepEqual(await check(), { authenticated: true });
  const owner = state.records.get(state.seed._id);
  owner.tokenVersion++;
  assert.deepEqual(await check(), { authenticated: false });
  owner.tokenVersion = 0; owner.isActive = false;
  assert.deepEqual(await check(), { authenticated: false });
  assert.equal(await state.auth.authenticateAdmin('owner', 'current-password'), null);
  owner.isActive = true;
  state.records.clear();
  assert.deepEqual(await check(), { authenticated: false });
  state.find.mock.mockImplementation(() => { throw new Error('private storage failure'); });
  assert.deepEqual(await check(), { authenticated: false });
});

test('password changes verify current credentials, atomically rotate versions and refresh only the current session', async (t) => {
  const state = await fixture(t);
  const response = await state.post();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  const owner = state.records.get(state.seed._id);
  assert.equal(owner.tokenVersion, 1);
  assert.equal(await verifyAdminPassword('replacement-password', owner.passwordHash), true);
  assert.equal(await verifyAdminPassword('current-password', owner.passwordHash), false);
  assert.equal(await state.auth.isAdminRequest(state.request()), false);
  const cookie = response.cookies.get(ADMIN_COOKIE);
  assert.ok(cookie);
  assert.equal(await state.auth.isAdminRequest(state.request(cookie.value)), true);
  assert.match(response.headers.get('set-cookie'), /HttpOnly/i);
  assert.match(response.headers.get('set-cookie'), /Secure/i);
  // Env bootstrap password cannot reset an existing account.
  assert.equal(await state.auth.authenticateAdmin('owner', process.env.ADMIN_PASSWORD), null);
  assert.ok(await state.auth.authenticateAdmin('owner', 'replacement-password'));
});

test('password changes reject anonymous, foreign-origin, wrong-password, malformed and weak requests without writes', async (t) => {
  const state = await fixture(t);
  assert.equal((await state.post({ token: 'invalid' })).status, 401);
  for (const options of [
    { headers: { origin: 'https://attacker.example' } },
    { headers: { 'sec-fetch-site': 'cross-site' } },
  ]) assert.equal((await state.post(options)).status, 403);
  assert.equal((await state.post({ headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await state.post({ raw: '{' })).status, 400);
  for (const body of [
    {}, { currentPassword: 'wrong', newPassword: 'replacement-password' },
    { currentPassword: 'current-password', newPassword: 'short' },
    { currentPassword: 'current-password', newPassword: 'x'.repeat(1025) },
  ]) assert.equal((await state.post({ body })).status, 400);
  assert.equal(state.update.mock.callCount(), 0);
  assert.equal(state.records.get(state.seed._id).tokenVersion, 0);
});

test('concurrent password changes commit once and reject the stale revision', async (t) => {
  const state = await fixture(t);
  const results = await Promise.all([state.post(), state.post()]);
  assert.deepEqual(results.map(response => response.status).sort(), [200, 409]);
  assert.equal(state.records.get(state.seed._id).tokenVersion, 1);
  assert.equal(results.filter(response => response.headers.has('set-cookie')).length, 1);
});

test('password change throttling returns Retry-After and database write failures preserve credentials', async (t) => {
  const state = await fixture(t);
  t.mock.method(GuestRateLimit, 'findOneAndUpdate', async () => ({ count: 11 }));
  const limited = await state.post();
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  t.mock.method(GuestRateLimit, 'findOneAndUpdate', async () => ({ count: 1 }));
  state.update.mock.mockImplementation(async () => { throw new Error('private write details'); });
  const failed = await state.post();
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.get('set-cookie'), null);
  assert.doesNotMatch(await failed.text(), /private write/);
  assert.equal(state.records.get(state.seed._id).tokenVersion, 0);
});
