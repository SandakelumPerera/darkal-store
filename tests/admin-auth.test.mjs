import assert from 'node:assert/strict';
import { createHmac, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { NextRequest, NextResponse } from 'next/server.js';
import { ADMIN_COOKIE, ADMIN_SESSION_TTL, adminSessionToken, isAdminRequest, readAdminSession } from '../lib/admin-auth.ts';

const secret = 'admin-test-secret-with-at-least-32-bytes';
const identity = { id: '000000000000000000000001', tokenVersion: 2 };
function environment(t) {
  for (const [key, value] of Object.entries({ NODE_ENV: 'production', ADMIN_SESSION_SECRET: secret })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
}
const request = (token = '', cookie = ADMIN_COOKIE) => new NextRequest('https://store.example', {
  headers: { cookie: `${cookie}=${token}` },
});
const signed = (session, key = secret) => {
  const payload = Buffer.from(typeof session === 'string' ? session : JSON.stringify(session)).toString('base64url');
  return `${payload}.${createHmac('sha256', key).update(payload).digest('base64url')}`;
};

test('production refuses issuance and verification for missing/short signing secrets', async (t) => {
  environment(t);
  const token = await adminSessionToken(identity);
  for (const invalid of ['', 'x'.repeat(31)]) {
    process.env.ADMIN_SESSION_SECRET = invalid;
    assert.equal(await isAdminRequest(request(token)), false);
    await assert.rejects(adminSessionToken(identity), /not configured/);
  }
  delete process.env.ADMIN_SESSION_SECRET;
  assert.equal(await isAdminRequest(request(token)), false);
  await assert.rejects(adminSessionToken(identity));
  process.env.ADMIN_SESSION_SECRET = 'é'.repeat(16);
  assert.equal(await isAdminRequest(request(await adminSessionToken(identity))), true);
});

test('sessions sign user ID, tokenVersion and an exact eight-hour lifetime', async (t) => {
  environment(t);
  const now = 1800000000000;
  const clock = t.mock.method(Date, 'now', () => now);
  const token = await adminSessionToken(identity);
  const [payload, signature] = token.split('.');
  assert.deepEqual(JSON.parse(Buffer.from(payload, 'base64url')), { sub: identity.id, tv: 2, iat: now / 1000, exp: now / 1000 + ADMIN_SESSION_TTL });
  assert.equal(signature, createHmac('sha256', secret).update(payload).digest('base64url'));
  assert.deepEqual(await readAdminSession(request(token)), identity);
  clock.mock.mockImplementation(() => now + ADMIN_SESSION_TTL * 1000 - 1);
  assert.equal(await isAdminRequest(request(token)), true);
  clock.mock.mockImplementation(() => now + ADMIN_SESSION_TTL * 1000);
  assert.equal(await isAdminRequest(request(token)), false);
});

test('verification rejects tampering, legacy cookies, invalid identities/versions and invalid times', async (t) => {
  environment(t);
  const iat = Math.floor(Date.now() / 1000);
  const session = { sub: identity.id, tv: 2, iat, exp: iat + ADMIN_SESSION_TTL };
  const token = await adminSessionToken(identity);
  for (const invalid of [
    '', 'x', 'a.b', 'a'.repeat(5000), `${token}.extra`,
    createHmac('sha256', secret).update('admin:owner').digest('hex'),
    signed(session, 'wrong-secret'), signed({ ...session, sub: 'owner' }),
    signed({ ...session, tv: -1 }), signed({ ...session, tv: '2' }), signed({ ...session, tv: undefined }),
    signed({ ...session, iat: iat + 1, exp: session.exp + 1 }),
    signed({ ...session, exp: iat }), signed({ ...session, exp: session.exp + 1 }),
    signed({ ...session, exp: String(session.exp) }), signed({ ...session, iat: iat + 0.5 }),
    signed(null), signed('not json'), signed({ sub: identity.id }),
    `${Buffer.from(JSON.stringify({ ...session, tv: 3 })).toString('base64url')}.${token.split('.')[1]}`,
  ]) assert.equal(await isAdminRequest(request(invalid)), false, invalid);
  process.env.ADMIN_SESSION_SECRET = 'rotated-secret-with-at-least-32-bytes';
  assert.equal(await isAdminRequest(request(token)), false);
});

test('signature checks run in Edge without Node crypto/Buffer and use the production host cookie', async () => {
  const source = ts.transpileModule(readFileSync(new URL('../lib/admin-auth.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(source, {
    exports, require(name) { assert.equal(name, 'server-only'); return {}; },
    process: { env: { NODE_ENV: 'production', ADMIN_SESSION_SECRET: secret } },
    crypto: webcrypto, TextEncoder, TextDecoder, btoa, atob,
  });
  assert.equal(exports.ADMIN_COOKIE, '__Host-chat_spices_admin');
  const token = await exports.adminSessionToken(identity);
  assert.equal(await exports.isAdminRequest(request(token, exports.ADMIN_COOKIE)), true);
  assert.equal(await exports.isAdminRequest(request(token, 'chat_spices_admin')), false);
});

test('proxy awaits signature verification before redirecting authenticated visitors', async (t) => {
  environment(t);
  const source = ts.transpileModule(readFileSync(new URL('../proxy.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports = {};
  runInNewContext(source, {
    exports,
    require(name) {
      if (name === 'next-intl/middleware') return { default: () => () => new Response('localized') };
      if (name === 'next/server') return { NextResponse };
      if (name === '@/lib/admin-auth') return { isAdminRequest };
      if (name === './utils/i18n/routing') return { routing: {} };
      throw new Error(`Unexpected import: ${name}`);
    },
  });
  assert.equal(await (await exports.default(request())).text(), 'localized');
  const authenticated = await exports.default(request(await adminSessionToken(identity)));
  assert.equal(new URL(authenticated.headers.get('location')).pathname, '/en/admin');
  const iat = Math.floor(Date.now() / 1000) - ADMIN_SESSION_TTL;
  const expired = await exports.default(request(signed({ sub: identity.id, tv: 2, iat, exp: iat + ADMIN_SESSION_TTL })));
  assert.equal(await expired.text(), 'localized');
});
