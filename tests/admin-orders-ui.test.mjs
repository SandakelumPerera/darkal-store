import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
import { createElement as h, useMemo } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider, useLocale, useTranslations } from 'next-intl';
import { adminOrderActions, orderActionTarget } from '../data/admin-order.ts';
import { formatPrice } from '../utils/money.ts';
import './register-react-modules.mjs';

const { useDataTable } = await import('../components/admin/data-table/use-data-table.ts');
const { DataTable } = await import('../components/admin/data-table/data-table.tsx');
const { OrderStatusBadge } = await import('../components/admin/orders/order-status.tsx');
const { OrderInformation } = await import('../components/admin/orders/order-information.tsx');
const { OrderHistory } = await import('../components/admin/orders/order-history.tsx');
const { Input } = await import('../components/ui/input.tsx');
const { Button } = await import('../components/ui/button.tsx');
const { AdminRetry } = await import('../components/admin/admin-status.tsx');
const require = createRequire(import.meta.url);
const messages = Object.fromEntries(['en', 'ar'].map((locale) => [locale,
  JSON.parse(readFileSync(new URL(`../messages/${locale}.json`, import.meta.url), 'utf8'))]));
const rows = Array.from({ length: 23 }, (_, index) => ({
  reference: `CS-20261127-${String(index + 1).padStart(12, '0')}`,
  customer: { firstName: index === 0 ? 'ليلى' : `Customer ${index}`, lastName: 'Ali' },
  createdAt: new Date(Date.UTC(2026, 10, index + 1)).toISOString(), method: index % 2 ? 'PICKUP' : 'DELIVERY',
  totalFils: 1000 + index, orderStatus: index % 2 ? 'CONFIRMED' : 'PENDING', paymentStatus: 'UNPAID',
}));
function load(name, exported, mocks) {
  const source = readFileSync(new URL(`../components/admin/orders/${name}.tsx`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } });
  const exports = {};
  runInNewContext(outputText, { exports, require: (name) => mocks[name] ?? require(name) });
  return exports[exported];
}
function render(locale, child) {
  return renderToStaticMarkup(h(NextIntlClientProvider, {
    locale, messages: messages[locale], timeZone: 'Asia/Amman',
  }, h('div', { dir: locale === 'ar' ? 'rtl' : 'ltr' }, child)));
}
let capturedTableOptions;
function renderTable(locale, initialState = {}, props = { data: rows.slice(-10).reverse(), total: 23 }) {
  const Table = load('order-table', 'OrderTable', {
    react: { useMemo }, 'next-intl': { useLocale, useTranslations },
    '@/data/order': { orderStatuses: ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'], paymentStatuses: ['UNPAID', 'PAID'] },
    '@/components/ui/input': { Input }, '@/components/ui/button': { Button },
    '@/utils/i18n/routing': { Link: ({ children, ...props }) => h('a', props, children) },
    '@/utils/money': { formatPrice }, '../admin-status': { AdminRetry },
    '../data-table/data-table': { DataTable },
    '../data-table/use-data-table': { useDataTable: (options) => { capturedTableOptions = options; return useDataTable(options); } },
    './order-status': { OrderStatusBadge }, './order-api': { ordersPath: '/admin/orders' },
  });
  const pagination = { pageIndex: 0, pageSize: 10, ...initialState.pagination };
  const total = props.total ?? props.data?.length ?? 0;
  const query = {
    data: props.data ? { items: props.data, total, page: pagination.pageIndex + 1, pageCount: Math.ceil(total / pagination.pageSize) } : undefined,
    retry() {}, loading: !props.data && !props.error,
    tableOptions: { manualPagination: true, manualFiltering: true, manualSorting: true, pageCount: Math.ceil(total / pagination.pageSize),
      state: { pagination, globalFilter: initialState.globalFilter ?? '', columnFilters: initialState.columnFilters ?? [],
        sorting: initialState.sorting ?? [{ id: 'createdAt', desc: true }] },
    },
  };
  return render(locale, h(Table, { query, error: props.error }));
}

test('orders display server pages with shared DataTablePagination and manual sorting/filtering', () => {
  const html = renderTable('en');
  const refs = [...html.matchAll(/<bdi>(CS-[^<]+)<\/bdi>/g)].map((match) => match[1]);
  assert.deepEqual(refs, rows.slice(-10).reverse().map((row) => row.reference));
  assert.match(html, /aria-sort="descending"/);
  assert.match(html, /aria-label="Next"/);
  assert.equal(capturedTableOptions.manualPagination, true);
  assert.equal(capturedTableOptions.manualFiltering, true);
  assert.equal(capturedTableOptions.manualSorting, true);
  const second = renderTable('en', { pagination: { pageIndex: 1 } }, { data: rows.slice(3, 13).reverse(), total: 23 });
  assert.match(second, new RegExp(rows[12].reference));
  assert.doesNotMatch(second, new RegExp(rows[22].reference));
});
test('server-filtered rows are not filtered or sorted again in the browser', () => {
  const filtered = renderTable('en', { globalFilter: 'server search', columnFilters: [
    { id: 'orderStatus', value: 'CONFIRMED' }, { id: 'paymentStatus', value: 'UNPAID' }, { id: 'method', value: 'PICKUP' },
  ] }, { data: [rows[21]], total: 1 });
  assert.match(filtered, new RegExp(rows[21].reference));
  assert.doesNotMatch(filtered, new RegExp(rows[22].reference));
  assert.equal((filtered.match(/<bdi>CS-/g) ?? []).length, 1);
  const sorted = renderTable('en', { sorting: [{ id: 'totalFils', desc: false }] }, { data: [rows[22], rows[0]], total: 2 });
  const refs = [...sorted.matchAll(/<bdi>(CS-[^<]+)<\/bdi>/g)].map(match => match[1]);
  assert.deepEqual(refs, [rows[22].reference, rows[0].reference]);
  assert.match(renderTable('en', { columnFilters: [{ id: 'paymentStatus', value: 'PAID' }] }, { data: [] }), /No matching orders/);
});
test('listing renders localized loading, empty, failure and RTL states without leaking contact details', () => {
  for (const locale of ['en', 'ar']) {
    const text = messages[locale].admin.orders;
    assert.ok(renderTable(locale, {}, {}).includes(text.loading));
    assert.ok(renderTable(locale, {}, { data: [] }).includes(text.empty));
    assert.ok(renderTable(locale, {}, { error: text.loadFailed }).includes(text.loadFailed));
    const html = renderTable(locale);
    assert.ok(html.includes(text.title) === false); // Heading belongs to the list container.
    assert.match(html, new RegExp(`dir="${locale === 'ar' ? 'rtl' : 'ltr'}"`));
    assert.doesNotMatch(html, /@example\.com|\+962/);
  }
});
test('detail information and history use saved bilingual delivery/pickup/contact/status snapshots', () => {
  const snapshot = {
    customer: { firstName: 'Ahmad', lastName: 'Ali', email: 'ahmad@example.com', mobile: '+962791234567' },
    deliveryAddress: { streetAddress: 'Saved Street', building: '12', apartment: '3', landmark: 'Saved landmark' },
    notes: 'Saved customer note',
    quotation: { fulfillment: { method: 'DELIVERY', city: { name: { en: 'Saved Amman', ar: 'عمّان المحفوظة' } } } },
  };
  const order = { snapshot, orderStatus: 'CONFIRMED', paymentStatus: 'UNPAID', fulfillmentStatus: 'UNFULFILLED' };
  for (const locale of ['en', 'ar']) {
    const html = render(locale, h(OrderInformation, { order }));
    for (const text of ['ahmad@example.com', '+962791234567', 'Saved Street', 'Saved customer note']) assert.ok(html.includes(text));
    assert.ok(html.includes(snapshot.quotation.fulfillment.city.name[locale]));
    const history = render(locale, h(OrderHistory, { history: [{ ...order, actor: 'ADMIN', at: '2026-11-27T10:00:00Z' }] }));
    assert.ok(history.includes(messages[locale].admin.orders.statuses.UNPAID));
  }
  const pickup = { ...order, snapshot: { ...snapshot, deliveryAddress: undefined, quotation: { fulfillment: {
    method: 'PICKUP', pickupLocation: { name: { en: 'Saved Store', ar: 'المتجر المحفوظ' },
      address: { en: 'Saved Pickup Address', ar: 'عنوان الاستلام المحفوظ' }, instructions: { en: 'Call us', ar: 'اتصل بنا' } },
  } } } };
  assert.match(render('en', h(OrderInformation, { order: pickup })), /Saved Pickup Address/);
});

function find(tree, type) {
  if (tree?.type === type) return tree;
  for (const child of [tree?.props?.children].flat(Infinity)) {
    if (child && typeof child === 'object') { const result = find(child, type); if (result) return result; }
  }
}
test('order actions lock repeated clicks, disable pending buttons, confirm cancellation and refresh conflicts', async () => {
  let resolve, calls = 0, updated = 0, refreshed = 0;
  let busy = false;
  let fail = false;
  const notifications = [];
  const t = (key) => key; t.has = () => true;
  const Actions = load('order-actions', 'OrderActions', {
    react: { useRef: () => ({ current: false }), useState: (initial) => [initial === false ? busy : 'CANCEL', () => {}] },
    'next-intl': { useTranslations: () => t }, '@/data/admin-order': { adminOrderActions, orderActionTarget },
    '@/components/ui/button': { Button: 'Button' }, '@/components/ui/toast': { toast: { add: (value) => notifications.push(value) } },
    '@/components/ui/alert-dialog': new Proxy({}, { get: (_, key) => key }), '../admin-status': { PendingLabel: 'PendingLabel' },
    './order-api': { updateOrder: async () => { calls++; if (fail) throw new Error('conflict'); return new Promise((done) => { resolve = done; }); },
      orderErrorCode: () => 'conflict' },
  });
  const props = { order: { reference: rows[0].reference, orderStatus: 'PENDING', revision: 0,
    snapshot: { quotation: { fulfillment: { method: 'DELIVERY' } } } },
    onUpdate: () => { updated++; }, onConflict: () => { refreshed++; } };
  const tree = Actions(props);
  const accept = find(tree, 'Button');
  accept.props.onClick(); accept.props.onClick();
  assert.equal(calls, 1);
  resolve({}); await new Promise(setImmediate);
  assert.equal(updated, 1);
  assert.equal(notifications[0].type, 'success');
  busy = true;
  assert.equal(find(Actions(props), 'Button').props.disabled, true);
  assert.ok(find(tree, 'AlertDialog'));
  assert.equal(find(tree, 'AlertDialogAction').props.variant, 'destructive');
  fail = true;
  accept.props.onClick(); await new Promise(setImmediate);
  assert.equal(refreshed, 1);
  assert.equal(notifications.at(-1).type, 'error');
  for (const status of ['COMPLETED', 'CANCELLED']) {
    assert.equal(find(Actions({ ...props, order: { ...props.order, orderStatus: status } }), 'Button'), undefined);
  }
});
