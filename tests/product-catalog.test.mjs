import assert from 'node:assert/strict';
import test from 'node:test';
import { catalogSorts, parseCatalogQuery } from '../data/product-catalog.ts';
import { publicProductVisibility } from '../lib/public-product-visibility.ts';

test('public catalog visibility does not filter unavailable published products', () => {
  assert.deepEqual(publicProductVisibility, { status: { $ne: false } });
  assert.equal(Object.hasOwn(publicProductVisibility, 'availability'), false);
});

test('catalog URL defaults and sort values match the storefront', () => {
  assert.deepEqual(parseCatalogQuery({ sort: 'unknown', page: '-1', minPrice: '-1', maxPrice: 'Infinity' }), {
    categories: [], search: undefined, minimumPrice: undefined, maximumPrice: undefined, sort: 'default', page: 1,
  });
  for (const { value } of catalogSorts) assert.equal(parseCatalogQuery({ sort: value }).sort, value);
});

test('category ordering, search text, price rounding and integer page parsing are preserved', () => {
  assert.deepEqual(parseCatalogQuery({
    category: 'tea,,spices', search: ' شاي ', minPrice: '0', maxPrice: '1.2345', page: '3a',
  }), {
    categories: ['tea', 'spices'], search: ' شاي ', minimumPrice: 0, maximumPrice: 1235, sort: 'default', page: 3,
  });
});
