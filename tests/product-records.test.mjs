import assert from 'node:assert/strict';
import test from 'node:test';
import { parseProductForm } from '../lib/product-form-parser.ts';
import { mapStorefrontRecord } from '../lib/storefront-product-record.ts';

const name = { en: 'Cumin', ar: 'كمون' };
const base = { categorySlug: 'spices', name, available_options: { ' 25g ': '101' },
  existingImages: ['https://example.com/cumin.webp'] };
const discount = { percentage: 50, isActive: true, expiresAt: '2099-01-15T00:00:00Z' };

function parse(product) {
  const form = new FormData();
  form.set('product', JSON.stringify(product));
  return parseProductForm(form);
}

test('server parses an optional replacement and accepts only a single file', () => {
  assert.equal(parse(base).image, undefined);
  const form = new FormData();
  form.set('product', JSON.stringify({ ...base, existingImages: [] }));
  form.append('images', new File([], 'empty.png', { type: 'image/png' }));
  assert.throws(() => parseProductForm(form), /imageInvalid/);
  form.set('images', new File(['photo'], 'cumin.png', { type: 'image/png' }));
  assert.equal(parseProductForm(form).image.name, 'cumin.png');
  form.append('image', new File(['photo'], 'replacement.png', { type: 'image/png' }));
  assert.throws(() => parseProductForm(form), /imageLimit/);
});

test('server parsing keeps omitted and explicitly cleared discounts distinct', () => {
  assert.equal(Object.hasOwn(parse(base).values, 'optionDiscounts'), false);
  assert.deepEqual(parse({ ...base, optionDiscounts: {} }).values.optionDiscounts, new Map());
  const { values } = parse({ ...base, optionDiscounts: { '25g': discount } });
  assert.deepEqual(values.available_options, { '25g': 101 });
  assert.deepEqual(values.optionDiscounts.get('25g'), { ...discount, expiresAt: new Date(discount.expiresAt) });
});

test('server rejects unknown options, non-integer percentages and normalized calendar dates', () => {
  assert.throws(() => parse({ ...base, optionDiscounts: { missing: discount } }), /unknown option/);
  for (const percentage of [0, 100, 5.5, '5']) {
    assert.throws(() => parse({ ...base, optionDiscounts: { '25g': { ...discount, percentage } } }), /whole percentage/);
  }
  for (const expiresAt of ['2026-02-30T00:00:00Z', '2026-01-01', '2026-01-01T00:00:00+01:00']) {
    assert.throws(() => parse({ ...base, optionDiscounts: { '25g': { ...discount, expiresAt } } }), /Invalid discount expiry/);
  }
});

test('Mongoose maps and plain records produce identical localized option snapshots', () => {
  const record = {
    _id: 'one', sku: 'SPC-0001', description: name, category: { en: 'Spices', ar: 'بهارات' },
    featured: true, availability: true, available_options: { '25g': 101, '50g': 250 },
    optionDiscounts: { '25g': { ...discount, expiresAt: null } }, images: [{ url: '/first' }, { url: '/second' }],
  };
  const result = mapStorefrontRecord(record, 0);
  assert.deepEqual(result, mapStorefrontRecord({
    ...record, available_options: new Map(Object.entries(record.available_options)),
    optionDiscounts: new Map(Object.entries(record.optionDiscounts)),
  }, 0));
  assert.deepEqual(result.options, [['25g', 50], ['50g', 250]]);
  assert.equal(result.priceMinor, 50);
  assert.deepEqual(result.name, name);
  assert.equal(result.categorySlug, 'spices');
  assert.equal(result.image, '/first');
  assert.equal(mapStorefrontRecord({ ...record, availability: false }, 0).availability, false);
});
