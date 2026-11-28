import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server.js';
import GuestRateLimit from '../models/GuestRateLimit.ts';

const input = {
  name: ' زائر <script> ', email: 'visitor@example.com', phone: '+962791234567',
  subject: ' A question ', message: ' مرحباً & hello\n<script>alert("hi")</script> ',
};

async function fixture(t) {
  for (const [key, value] of Object.entries({
    MONGODB_URI: 'mongodb://127.0.0.1:27017/contact_test',
    GUEST_CHECKOUT_SECRET: 'test-contact-secret-at-least-32-bytes', APP_ORIGIN: 'https://store.example',
    BREVO_API_KEY: 'private-api-key', BREVO_SENDER_EMAIL: 'store@example.com',
    BREVO_SENDER_NAME: 'Store', CONTACT_RECIPIENT_EMAIL: 'inbox@example.com', ORDER_TRUSTED_IP_HEADER: '',
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
  t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(GuestRateLimit, 'init', async () => GuestRateLimit);
  const limits = new Map();
  const limit = t.mock.method(GuestRateLimit, 'findOneAndUpdate', async ({ _id }, update) => {
    assert.ok(update.$inc.count);
    const count = (limits.get(_id) ?? 0) + 1;
    limits.set(_id, count);
    return { count };
  });
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }));
  const { POST } = await import('../app/api/contact/route.ts');
  const post = async (body = input, options = {}) => POST(new NextRequest('https://store.example/api/contact', {
    method: 'POST', headers: { origin: 'https://store.example', 'content-type': 'application/json', ...options.headers },
    body: options.raw ?? JSON.stringify(body),
  }));
  return { post, fetch, limit };
}

test('contact sends only to the configured inbox with reply-to and escaped bilingual content', async (t) => {
  const { post, fetch } = await fixture(t);
  const response = await post();
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = JSON.parse(fetch.mock.calls[0].arguments[1].body);
  assert.deepEqual(body.to, [{ email: 'inbox@example.com' }]);
  assert.deepEqual(body.replyTo, { email: input.email });
  assert.equal(body.subject, 'Contact: A question');
  assert.match(body.textContent, /زائر <script>/);
  assert.match(body.textContent, /Phone: \+962791234567/);
  assert.match(body.htmlContent, /&lt;script&gt;/);
  assert.match(body.htmlContent, /&amp;/);
  assert.doesNotMatch(body.htmlContent, /<script>/);
  assert.equal((await post({ ...input, phone: undefined })).status, 200);
});

test('contact rejects foreign origins, malformed bodies and invalid fields before email', async (t) => {
  const { post, fetch } = await fixture(t);
  for (const headers of [
    { origin: 'https://attacker.example' }, { origin: '' }, { 'sec-fetch-site': 'cross-site' },
  ]) assert.equal((await post(input, { headers })).status, 403);
  assert.equal((await post(input, { headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await post(input, { raw: '{' })).status, 400);
  assert.equal((await post(input, { raw: 'x'.repeat(32769), headers: { 'content-length': '1' } })).status, 413);
  for (const changes of [
    { name: ' ' }, { email: 'invalid' }, { subject: ' ' }, { message: '' },
    { phone: 123 }, { phone: 'x'.repeat(41) }, { name: 'x'.repeat(101) },
    { subject: 'x'.repeat(201) }, { message: 'x'.repeat(5001) },
    { subject: 'Hello\r\nBcc: attacker@example.com' }, { to: 'attacker@example.com' },
  ]) assert.equal((await post({ ...input, ...changes })).status, 400);
  assert.equal(fetch.mock.callCount(), 0);
});

test('contact enforces sender and network budgets with Retry-After', async (t) => {
  const { post, fetch } = await fixture(t);
  for (let i = 0; i < 5; i++) assert.equal((await post()).status, 200);
  const limited = await post({ ...input, email: input.email.toUpperCase() });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
  assert.equal(fetch.mock.callCount(), 5);
  for (let i = 0; i < 14; i++) assert.equal((await post({})).status, 400);
  assert.equal((await post({})).status, 429);
  assert.equal(fetch.mock.callCount(), 5);
});

test('contact fails closed for missing configuration, storage and provider failures', async (t) => {
  const { post, fetch, limit } = await fixture(t);
  delete process.env.CONTACT_RECIPIENT_EMAIL;
  assert.equal((await post()).status, 503);
  assert.equal(fetch.mock.callCount(), 0);
  process.env.CONTACT_RECIPIENT_EMAIL = 'inbox@example.com';
  fetch.mock.mockImplementation(async () => new Response('private provider details', { status: 500 }));
  const response = await post();
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { code: 'contactUnavailable' });
  limit.mock.mockImplementation(async () => { throw new Error('private database details'); });
  const unavailable = await post();
  assert.equal(unavailable.status, 500);
  assert.doesNotMatch(await unavailable.text(), /private/);
});
