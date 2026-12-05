import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server.js';
import Product from '../models/Product.ts';
import Category from '../models/Category.ts';
import { ADMIN_COOKIE, adminSessionToken } from '../lib/admin-auth.ts';
import { adminIdentity, adminUserFixture, mockAdminDatabase } from './helpers/admin-user-fixture.mjs';
import { matchesAdminFilter, sortRecords } from './helpers/admin-list-fixture.mjs';
const categoryNames = {
  herbs: { en: 'Herbs', ar: 'أعشاب' },
  spices: { en: 'Spices', ar: 'بهارات' },
};

test('products API applies server pagination, bilingual literal search, category/availability filters and stable sorting', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/product_list_test';
  mockAdminDatabase(t); adminUserFixture(t);
  t.mock.method(Category, 'find', () => ({ sort: () => ({ lean: async () => [
    { _id: '000000000000000000000101', slug: 'herbs', code: 'HRB', name: categoryNames.herbs, enabled: true, sortOrder: 0 },
    { _id: '000000000000000000000102', slug: 'spices', code: 'SPC', name: categoryNames.spices, enabled: true, sortOrder: 1 },
  ] }) }));
  const records = Array.from({ length: 63 }, (_, index) => Product.hydrate({
    _id: index.toString(16).padStart(24, '0'), sku: `SPC-${String(index + 1).padStart(4, '0')}`,
    name: { en: index === 0 ? 'Cumin.*' : `Spice ${index}`, ar: 'كمون' },
    description: { en: 'Ground spice', ar: 'بهارات مطحونة' },
    category: categoryNames[index % 2 ? 'herbs' : 'spices'],
    availability: index % 2 === 0, featured: index % 3 === 0, status: index < 61,
    available_options: { small: 1000 }, product_image_urls: [], createdAt: new Date(1800000000000 + index * 1000),
  }));
  let lastCountFilter, lastQuery;
  t.mock.method(Product, 'countDocuments', async filter => {
    lastCountFilter = filter;
    return records.filter(record => matchesAdminFilter(record, filter)).length;
  });
  t.mock.method(Product, 'find', filter => {
    const query = { filter, skip: 0, limit: 0, sort: {} }; lastQuery = query;
    return {
      sort(sort) { query.sort = sort; return this; },
      skip(skip) { query.skip = skip; return this; },
      limit(limit) { query.limit = limit; return Promise.resolve(sortRecords(records.filter(record => matchesAdminFilter(record, filter)), query.sort).slice(query.skip, query.skip + limit)); },
    };
  });
  const { GET } = await import('../app/api/admin/products/route.ts');
  const token = await adminSessionToken(adminIdentity);
  const get = async (query = {}, authenticated = true) => {
    const response = await GET(new NextRequest(`https://store.example/api/admin/products?${new URLSearchParams(query)}`, {
      headers: { cookie: authenticated ? `${ADMIN_COOKIE}=${token}` : '' },
    }));
    return { status: response.status, body: await response.json() };
  };
  assert.equal((await get({}, false)).status, 401);
  const first = (await get()).body;
  assert.equal(first.items.length, 10);
  assert.equal(first.total, 61);
  assert.equal(first.pageCount, 7);
  assert.equal(typeof first.items[0]._id, 'string');
  assert.deepEqual(first.items[0].available_options, { small: 1000 });
  assert.deepEqual(lastQuery.sort, { createdAt: -1, _id: -1 });
  const second = (await get({ page: '2', pageSize: '10' })).body;
  assert.equal(new Set([...first.items, ...second.items].map(item => item._id)).size, 20);
  assert.equal(lastQuery.skip, 10);
  assert.deepEqual(lastQuery.filter, lastCountFilter);
  assert.equal((await get({ pageSize: '1000' })).body.items.length, 50);
  assert.equal(lastQuery.limit, 50);
  const last = (await get({ page: '99' })).body;
  assert.equal(last.page, 7);
  assert.equal(last.items.length, 1);
  const filtered = (await get({ category: 'spices', availability: 'true', featured: 'true' })).body;
  assert.equal(filtered.total, 11);
  assert.ok(filtered.items.every(item => item.availability && item.featured));
  assert.equal((await get({ availability: 'false' })).body.total, 30);
  assert.equal((await get({ search: 'كمون' })).body.total, 61);
  assert.equal((await get({ search: '.*' })).body.total, 1);
  assert.equal((await get({ search: 'SPC-0001' })).body.total, 1);
  assert.deepEqual((await get({ search: 'missing', page: '99' })).body, { items: [], total: 0, page: 1, pageCount: 0 });
  await get({ sortBy: 'product', sortDirection: 'asc', locale: 'ar' });
  assert.deepEqual(lastQuery.sort, { 'name.ar': 1, _id: 1 });
  for (const query of [{ page: '-1' }, { pageSize: '0' }, { availability: 'yes' },
    { featured: 'yes' }, { sortBy: '$where' }, { search: 'x'.repeat(201) }]) {
    assert.equal((await get(query)).status, 400);
  }
  // Existing SKU-generation params remain a separate operation.
  t.mock.method(Product, 'find', () => ({ lean: async () => [{ sku: 'SPC-0009' }] }));
  t.mock.method(Product, 'exists', async () => false);
  assert.deepEqual((await get({ categorySlug: 'spices' })).body, { sku: 'SPC-0010' });
});

test('catalog consumers explicitly fetch every bounded page instead of truncating editors at ten products', async (t) => {
  const calls = [];
  const signal = new AbortController().signal;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const query = new URL(url, 'https://store.example').searchParams;
    calls.push(Number(query.get('page')));
    assert.equal(query.get('pageSize'), '50');
    assert.equal(options.signal, signal);
    return Response.json({ items: [{ _id: query.get('page') }], total: 101, page: Number(query.get('page')), pageCount: 3 });
  });
  const { listProducts } = await import('../components/admin/products/product-api.ts');
  assert.deepEqual((await listProducts(signal)).products.map(item => item._id), ['1', '2', '3']);
  assert.deepEqual(calls, [1, 2, 3]);
});
