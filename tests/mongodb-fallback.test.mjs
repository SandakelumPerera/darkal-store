import assert from 'node:assert/strict';
import test from 'node:test';

process.env.MONGODB_URI ||= 'mongodb://127.0.0.1:27017/test';

const { isDatabaseConnectionError, withDatabaseFallback } = await import('../lib/mongodb.ts');

test('isDatabaseConnectionError detects querySrv ENOTFOUND and nested causes', () => {
  const srvError = Object.assign(new Error('querySrv ENOTFOUND _mongodb._tcp.cluster0.nimdyax.mongodb.net'), {
    code: 'ENOTFOUND',
    syscall: 'querySrv',
  });
  const wrapped = new Error('Server selection failed', { cause: srvError });

  assert.equal(isDatabaseConnectionError(srvError), true);
  assert.equal(isDatabaseConnectionError(wrapped), true);
  assert.equal(isDatabaseConnectionError(new TypeError('Invalid product shape')), false);
});

test('withDatabaseFallback returns fallback on MongoDB connection errors', async () => {
  const warnings = [];
  const originalWarn = console.warn;
  console.warn = (...args) => warnings.push(args.join(' '));

  try {
    const result = await withDatabaseFallback(async () => {
      throw Object.assign(new Error('querySrv ENOTFOUND _mongodb._tcp.cluster0.nimdyax.mongodb.net'), {
        code: 'ENOTFOUND',
      });
    }, [], 'getCategories');

    assert.deepEqual(result, []);
    assert.equal(warnings.length, 1);
  } finally {
    console.warn = originalWarn;
  }
});

test('withDatabaseFallback rethrows non-connection errors', async () => {
  await assert.rejects(
    () => withDatabaseFallback(async () => {
      throw new TypeError('Unexpected mapping error');
    }, [], 'getCategories'),
    TypeError,
  );
});
