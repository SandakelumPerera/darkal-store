import assert from 'node:assert/strict';
import test from 'node:test';
import { CartQuoteRequestError, fetchCartQuote } from '../lib/cart-quote-client.ts';
import { cartQuoteView, createQuoteController } from '../lib/cart-quote-controller.ts';

const item = { type: 'bundle', offerId: '000000000000000000000001', quantity: 1 };
const request = { items: [item], discountCode: 'SAVE' };
const quotation = { items: [item], currency: 'JOD', finalMerchandiseTotalFils: 1000 };
const wait = () => new Promise((resolve) => setTimeout(resolve, 10));
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

test('client submits only selections to the existing quote endpoint with cancellation and no-store', async () => {
  const signal = new AbortController().signal;
  const result = await fetchCartQuote(request, signal, async (url, options) => {
    assert.equal(url, '/api/cart/quote');
    assert.equal(options.method, 'POST');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.signal, signal);
    assert.deepEqual(JSON.parse(options.body), request);
    return Response.json({ quotation });
  });
  assert.deepEqual(result, quotation);
});

test('structured server failures stay separate from selections and malformed successful payloads fail closed', async () => {
  const failure = { code: 'offerExpired', issues: [{ code: 'offerExpired', path: ['items', 0] }] };
  await assert.rejects(fetchCartQuote(request, new AbortController().signal,
    async () => Response.json(failure, { status: 422 })),
  (error) => error instanceof CartQuoteRequestError && error.failure.code === 'offerExpired');
  for (const data of [{}, { quotation: { ...quotation, finalMerchandiseTotalFils: -1 } }]) {
    await assert.rejects(fetchCartQuote(request, new AbortController().signal, async () => Response.json(data)));
  }
});

test('controller debounces rapid changes and immediately hides old totals while refreshing', async () => {
  const calls = [];
  const controller = createQuoteController(async (input) => { calls.push(input); return quotation; }, 0);
  controller.schedule(request);
  controller.schedule({ items: [{ ...item, quantity: 2 }] });
  controller.schedule({ items: [{ ...item, quantity: 3 }] });
  await wait();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].items[0].quantity, 3);
  assert.equal(controller.state.getState().status, 'success');
  controller.schedule(request);
  assert.equal(controller.state.getState().quotation, null);
  assert.equal(controller.state.getState().status, 'loading');
  controller.cancel();
});

test('late success cannot overwrite newer results, even when fetch ignores AbortSignal', async () => {
  const first = deferred();
  const second = deferred();
  let count = 0;
  const signals = [];
  const controller = createQuoteController((_request, signal) => {
    signals.push(signal);
    return ++count === 1 ? first.promise : second.promise;
  }, 0);
  controller.schedule(request);
  await wait();
  controller.schedule({ items: [{ ...item, quantity: 2 }] });
  assert.equal(signals[0].aborted, true);
  await wait();
  second.resolve({ ...quotation, finalMerchandiseTotalFils: 2000 });
  await wait();
  first.resolve(quotation);
  await wait();
  assert.equal(controller.state.getState().quotation.finalMerchandiseTotalFils, 2000);
  controller.cancel();
});

test('network failures and retry do not mutate or discard cart selections', async () => {
  let fail = true;
  const controller = createQuoteController(async () => {
    if (fail) throw new TypeError('offline');
    return quotation;
  }, 0);
  controller.schedule(request);
  await wait();
  assert.equal(controller.state.getState().failure.code, 'networkError');
  assert.equal(controller.state.getState().quotation, null);
  fail = false;
  controller.schedule(request);
  assert.equal(controller.state.getState().failure.code, 'networkError', 'retrying must not collapse existing feedback');
  await wait();
  assert.equal(controller.state.getState().status, 'success');
  assert.equal(controller.state.getState().failure, null);
  controller.schedule({ items: [] });
  assert.equal(controller.state.getState().quotation, null);
  assert.equal(controller.state.getState().status, 'idle');
  assert.equal(request.items.length, 1);
  controller.cancel();
});

test('late failures are ignored and current invalid-code errors retain structured paths', async () => {
  const pending = deferred();
  let count = 0;
  const failure = { code: 'codeExpired', issues: [{ code: 'codeExpired', path: ['discountCode'], message: 'expired' }] };
  const controller = createQuoteController(async () => {
    count++;
    if (count === 1) return pending.promise;
    if (count === 2) return quotation;
    throw new CartQuoteRequestError(failure);
  }, 0);
  controller.schedule(request);
  await wait();
  controller.schedule({ items: [item] });
  await wait();
  pending.reject(new TypeError('late failure'));
  await wait();
  assert.equal(controller.state.getState().status, 'success');
  controller.schedule(request);
  await wait();
  assert.equal(controller.state.getState().failure.code, 'codeExpired');
  assert.deepEqual(controller.state.getState().failure.issues[0].path, ['discountCode']);
  assert.equal(request.discountCode, 'SAVE');
  controller.cancel();
});

test('unchanged-cart background checks retain displayed prices but cannot authorize checkout', async () => {
  const pending = deferred();
  let count = 0;
  const controller = createQuoteController(async () => ++count === 1 ? quotation : pending.promise, 0);
  controller.schedule(request);
  await wait();
  assert.equal(cartQuoteView(controller.state.getState(), request, true).canCheckout, true);
  controller.schedule(request);
  const view = cartQuoteView(controller.state.getState(), request, true);
  assert.equal(view.quotation, quotation);
  assert.equal(view.refreshing, true);
  assert.equal(view.loading, true);
  assert.equal(view.canCheckout, false);
  await wait();
  pending.resolve({ ...quotation, finalMerchandiseTotalFils: 1100 });
  await wait();
  const updated = cartQuoteView(controller.state.getState(), request, true);
  assert.equal(updated.quotation.finalMerchandiseTotalFils, 1100);
  assert.equal(updated.canCheckout, true);
  controller.cancel();
});

test('a changed cart cannot display or check out using an older quotation before effects run', async () => {
  const controller = createQuoteController(async () => quotation, 0);
  controller.schedule(request);
  await wait();
  const changed = { items: [{ ...item, quantity: 2 }], discountCode: 'OTHER' };
  const view = cartQuoteView(controller.state.getState(), changed, true);
  assert.equal(view.quotation, null);
  assert.equal(view.canCheckout, false);
  assert.equal(view.loading, true);
  controller.cancel();
});

test('clearing a cart aborts pending coupon checks and ignores late errors when adding again', async () => {
  const pending = deferred();
  let calls = 0;
  const controller = createQuoteController(async () => { calls++; return pending.promise; }, 0);
  controller.schedule(request);
  await wait();
  const empty = { items: [] };
  controller.schedule(empty);
  pending.reject(new CartQuoteRequestError({ code: 'codeExpired', issues: [] }));
  await wait();
  const view = cartQuoteView(controller.state.getState(), empty, true);
  assert.equal(controller.state.getState().status, 'idle');
  assert.equal(view.failure, null);
  assert.equal(view.loading, false);
  assert.equal(view.canCheckout, false);
  assert.equal(calls, 1, 'empty carts must not be sent for quotation');
  assert.equal(cartQuoteView(controller.state.getState(), { items: [item] }, true).failure, null);
  controller.cancel();
});
