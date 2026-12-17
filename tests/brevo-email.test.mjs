import assert from 'node:assert/strict';
import test from 'node:test';
import { BrevoEmailError, sendBrevoEmail } from '../lib/email/brevo.ts';

function configure(t) {
  for (const [key, value] of Object.entries({
    BREVO_API_KEY: 'private-test-key', BREVO_SENDER_EMAIL: 'store@example.com', BREVO_SENDER_NAME: 'Store', BREVO_BCC_EMAIL: '',
  })) {
    const previous = process.env[key];
    process.env[key] = value;
    t.after(() => previous === undefined ? delete process.env[key] : process.env[key] = previous);
  }
}

const email = { to: 'inbox@example.com', subject: 'Question', html: '<p>Hello</p>', text: 'Hello' };

test('Brevo sends the documented payload with optional reply-to and a five-second timeout', async (t) => {
  configure(t);
  const signal = new AbortController().signal;
  const timeout = t.mock.method(AbortSignal, 'timeout', (ms) => {
    assert.equal(ms, 5000);
    return signal;
  });
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls++;
    assert.equal(url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['api-key'], 'private-test-key');
    assert.equal(options.signal, signal);
    assert.equal(options.redirect, 'error');
    const body = JSON.parse(options.body);
    assert.deepEqual(body, {
      sender: { email: 'store@example.com', name: 'Store' }, to: [{ email: email.to }],
      subject: email.subject, htmlContent: email.html, textContent: email.text,
      ...(calls === 1 ? { replyTo: { email: 'visitor@example.com' } } : {}),
    });
    return new Response(null, { status: 201 });
  });
  await sendBrevoEmail({ ...email, replyTo: 'visitor@example.com' });
  await sendBrevoEmail(email);
  assert.equal(timeout.mock.callCount(), 2);
});

test('Brevo rejects missing configuration before fetching', async (t) => {
  configure(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => assert.fail('Unexpected fetch'));
  for (const key of ['BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'BREVO_SENDER_NAME']) {
    const value = process.env[key];
    delete process.env[key];
    await assert.rejects(sendBrevoEmail(email), { code: 'configuration' });
    process.env[key] = value;
  }
  process.env.BREVO_SENDER_EMAIL = 'invalid';
  await assert.rejects(sendBrevoEmail(email), { code: 'configuration' });
  assert.equal(fetch.mock.callCount(), 0);
});

test('Brevo reports provider, network and timeout failures without private details', async (t) => {
  configure(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response('private provider body', { status: 401 }));
  await assert.rejects(sendBrevoEmail(email), (error) => {
    assert.ok(error instanceof BrevoEmailError);
    assert.equal(error.code, 'provider');
    assert.equal(error.status, 401);
    assert.doesNotMatch(error.message, /private/);
    return true;
  });
  fetch.mock.mockImplementation(async () => { throw new Error('private credentials'); });
  await assert.rejects(sendBrevoEmail(email), { code: 'network' });
  const controller = new AbortController();
  t.mock.method(AbortSignal, 'timeout', (ms) => {
    assert.equal(ms, 5000);
    return controller.signal;
  });
  fetch.mock.mockImplementation(async (_url, { signal }) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    controller.abort();
  }));
  await assert.rejects(sendBrevoEmail(email), { code: 'timeout' });
});

test('Brevo attaches configured BCC recipients, skips duplicates of to, and rejects invalid BCC', async (t) => {
  configure(t);
  const payloads = [];
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return new Response(null, { status: 201 });
  });
  process.env.BREVO_BCC_EMAIL = 'archive@example.com, INBOX@example.com';
  await sendBrevoEmail(email);
  assert.deepEqual(payloads[0].bcc, [{ email: 'archive@example.com' }]);

  process.env.BREVO_BCC_EMAIL = 'INBOX@example.com';
  await sendBrevoEmail(email);
  assert.equal('bcc' in payloads[1], false);

  process.env.BREVO_BCC_EMAIL = 'not-an-email';
  await assert.rejects(sendBrevoEmail(email), { code: 'configuration' });
  assert.equal(payloads.length, 2);
});
