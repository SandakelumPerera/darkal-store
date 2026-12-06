import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import ts from 'typescript';
import { orderDateBounds } from '../lib/admin-order-dates.ts';
import { invalidateCache, tagsForMutation } from '../lib/cache-tags.ts';
import { invalidations } from './helpers/next-cache.mjs';
import { readAdminListQuery } from '../lib/admin-list-query.ts';

function harness(pollMs) {
  const slots = [], timers = new Map(), intervals = new Map(), calls = [], listeners = new Map();
  const document = { hidden: false, addEventListener(name, callback) { listeners.set(name, callback); },
    removeEventListener(name, callback) { if (listeners.get(name) === callback) listeners.delete(name); } };
  const window = { setInterval(callback) { intervals.set(++timerId, callback); return timerId; },
    clearInterval(id) { intervals.delete(id); } };
  let cursor = 0, timerId = 0, pending = [];
  const same = (a, b) => a?.length === b.length && a.every((value, index) => Object.is(value, b[index]));
  const exports = {};
  runInNewContext(ts.transpileModule(readFileSync(new URL('../components/admin/data-table/use-server-table.ts', import.meta.url), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, {
    exports, URLSearchParams, AbortController, document, window,
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; }, clearTimeout(id) { timers.delete(id); },
    require(name) {
      if (name === '@tanstack/react-table') return { functionalUpdate: (value, previous) => typeof value === 'function' ? value(previous) : value };
      if (name === '../admin-api') return { adminRequest: (url, options) => new Promise((resolve, reject) => calls.push({ url, options, resolve, reject })) };
      if (name === 'react') return {
        useState(initial) { const index = cursor++; slots[index] ??= { value: initial }; return [slots[index].value,
          update => slots[index].value = typeof update === 'function' ? update(slots[index].value) : update]; },
        useRef(initial) { const index = cursor++; slots[index] ??= { current: initial }; return slots[index]; },
        useCallback(callback, deps) { const index = cursor++; if (!same(slots[index]?.deps, deps)) slots[index] = { value: callback, deps }; return slots[index].value; },
        useEffect(callback, deps) { const index = cursor++; if (!same(slots[index]?.deps, deps)) {
          const previous = slots[index]; slots[index] = { deps }; pending.push(() => { previous?.cleanup?.(); slots[index].cleanup = callback(); });
        } },
      };
      throw new Error(`Unexpected module ${name}`);
    },
  });
  let view = { search: '', filters: [], sorting: [], pagination: { pageIndex: 2, pageSize: 10 } };
  const setView = update => { view = typeof update === 'function' ? update(view) : update; };
  const render = () => {
    cursor = 0;
    const value = exports.useServerTable('/api/admin/orders', view, setView, 'en', pollMs);
    const effects = pending; pending = []; effects.forEach(effect => effect());
    return value;
  };
  return { render, calls, document, listeners, intervals, get view() { return view; },
    tick() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(callback => callback()); },
    poll() { for (const callback of intervals.values()) callback(); },
    unmount() { for (const slot of slots) slot?.cleanup?.(); },
  };
}
const settle = () => new Promise(setImmediate);

test('server table debounces search, resets filter pages and aborts obsolete requests', async () => {
  const state = harness();
  let query = state.render();
  assert.equal(new URL(state.calls[0].url, 'https://store.example').searchParams.get('page'), '3');
  query.tableOptions.onGlobalFilterChange('cu'); query = state.render();
  assert.equal(state.view.pagination.pageIndex, 0);
  assert.equal(query.loading, true);
  assert.equal(state.calls[0].options.signal.aborted, true);
  query.tableOptions.onGlobalFilterChange('cumin'); state.render();
  assert.equal(state.calls.length, 1);
  state.tick(); query = state.render();
  assert.equal(state.calls.length, 2);
  assert.match(state.calls[1].url, /search=cumin/);
  state.calls[0].resolve({ items: [{ stale: true }], page: 3, total: 30, pageCount: 3 });
  await settle(); assert.equal(state.render().data, undefined);
  state.calls[1].resolve({ items: [{ name: 'Cumin' }], page: 1, total: 1, pageCount: 1 });
  await settle(); query = state.render();
  assert.equal(query.data.items[0].name, 'Cumin');
  query.tableOptions.onPaginationChange({ pageIndex: 4, pageSize: 10 }); query = state.render();
  assert.equal(query.data, undefined);
  query.tableOptions.onColumnFiltersChange([{ id: 'method', value: 'PICKUP' }]); query = state.render();
  assert.equal(state.view.pagination.pageIndex, 0);
  assert.match(state.calls.at(-1).url, /method=PICKUP/);
  assert.equal(query.tableOptions.manualPagination, true);
  assert.equal(query.tableOptions.manualFiltering, true);
});

test('server table preserves server page bounds, reports errors and retries without stale totals', async () => {
  const state = harness(); state.render();
  state.calls[0].resolve({ items: [], total: 0, page: 1, pageCount: 0 });
  await settle(); let query = state.render();
  assert.equal(query.tableOptions.state.pagination.pageIndex, 0);
  assert.equal(query.tableOptions.pageCount, 0);
  query.retry(); query = state.render();
  assert.equal(query.loading, true); assert.equal(query.data, undefined);
  state.calls.at(-1).reject(new Error('unavailable'));
  await settle(); query = state.render();
  assert.equal(query.error.message, 'unavailable');
  assert.equal(query.loading, false);
});

test('Jordan date filters use Monday weeks and exclusive end boundaries across months', () => {
  const now = new Date('2026-01-01T10:00:00Z');
  const today = orderDateBounds('today', undefined, undefined, now);
  assert.equal(today.$gte.toISOString(), '2025-12-31T21:00:00.000Z');
  assert.equal(today.$lt.toISOString(), '2026-01-01T21:00:00.000Z');
  const week = orderDateBounds('week', undefined, undefined, now);
  assert.equal(week.$gte.toISOString(), '2025-12-28T21:00:00.000Z');
  assert.equal(week.$lt.toISOString(), '2026-01-04T21:00:00.000Z');
  const single = orderDateBounds('custom', '2028-02-29', '2028-02-29');
  assert.equal(single.$lt.toISOString(), '2028-02-29T21:00:00.000Z');
  assert.throws(() => orderDateBounds('custom', '2026-02-30', '2026-03-01'));
  assert.throws(() => orderDateBounds('custom', '2026-03-02', '2026-03-01'));
  assert.equal(readAdminListQuery(new URLSearchParams('dateMode=custom&startDate=2026-01-01&endDate=2026-01-01&orderStatus=PENDING'), 'orders').orderStatus, 'PENDING');
  assert.throws(() => readAdminListQuery(new URLSearchParams('dateMode=custom&startDate=2026-03-02&endDate=2026-03-01'), 'orders'));
});

test('order polling pauses when hidden, resumes on visibility, and cleans up', async () => {
  const state = harness(30_000); state.render();
  assert.equal(state.intervals.size, 1);
  state.calls[0].resolve({ items: [], page: 1, total: 0, pageCount: 0 });
  await settle(); state.render(); state.poll(); state.render();
  assert.equal(state.calls.length, 2);
  state.document.hidden = true; state.poll(); state.render();
  assert.equal(state.calls.length, 2);
  state.calls[1].resolve({ items: [], page: 1, total: 0, pageCount: 0 });
  await settle(); state.render();
  state.document.hidden = false; state.listeners.get('visibilitychange')(); state.render();
  assert.equal(state.calls.length, 3);
  state.unmount();
  assert.equal(state.intervals.size, 0);
  assert.equal(state.listeners.size, 0);
  assert.equal(state.calls[2].options.signal.aborted, true);
});

test('cache mutation tags cover dependent public and admin data', () => {
  assert.deepEqual(tagsForMutation('category'), ['categories', 'catalog', 'admin-products']);
  assert.deepEqual(tagsForMutation('product'), ['catalog', 'offers', 'admin-products', 'admin-offers']);
  assert.deepEqual(tagsForMutation('offer'), ['offers', 'admin-offers']);
  assert.deepEqual(tagsForMutation('discount'), ['discounts', 'admin-discounts']);
  assert.deepEqual(tagsForMutation('delivery'), ['delivery']);
  invalidations.length = 0;
  invalidateCache('product');
  assert.deepEqual(invalidations, tagsForMutation('product').map(tag => ({ tag, profile: { expire: 0 } })));
});
