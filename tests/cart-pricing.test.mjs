import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCartQuotation } from '../lib/cart-pricing.ts';
import { evaluateCartDiscount } from '../lib/cart-discount.ts';
import { parseCartQuotation, maxCartBodyBytes } from '../lib/cart-validation.ts';
import { readCartQuotationJson } from '../lib/cart-quotation-http.ts';

const id = (n) => String(n).padStart(24, '0');
const now = Date.UTC(2026, 10, 24);
const product = { type: 'product', productId: id(1), optionKey: '5g', quantity: 2 };
const bundle = { type: 'bundle', offerId: id(2), quantity: 2 };
function fixtures() {
  return {
    products: new Map([[id(1), {
      availability: true, status: true, available_options: { '5g': 1001 },
      optionDiscounts: { '5g': { percentage: 50, isActive: true, expiresAt: new Date(now + 1) } },
    }]]),
    offers: new Map([[id(2), {
      items: [{ productId: id(1), optionKey: '5g', quantity: 2 }],
      discountFils: 502, isActive: true, expiresAt: new Date(now + 1),
    }]]),
    discountCode: {
      code: 'SAVE', type: 'percentage', value: 25, minimumSubtotalFils: 0,
      isActive: true, expiresAt: new Date(now + 1),
    },
  };
}
const quote = (items, data = fixtures(), discountCode) =>
  calculateCartQuotation({ items, ...(discountCode && { discountCode }) }, data, now);
const fails = (action, code) => assert.throws(action, (error) => error.issues?.[0].code === code);

test('product quotation uses live option price, half-up discount per unit and safe response fields', () => {
  const result = quote([product]);
  assert.equal(result.currency, 'JOD');
  assert.equal(result.items[0].originalUnitPriceFils, 1001);
  assert.equal(result.items[0].discount.amountFils, 501);
  assert.equal(result.items[0].discount.percentage, 50);
  assert.equal(result.items[0].effectiveUnitPriceFils, 500);
  assert.equal(result.items[0].lineTotalFils, 1000);
  assert.equal(result.items[0].originalLineTotalFils, 2002);
  assert.equal(result.merchandiseSubtotalFils, 1000);
  assert.equal(result.finalMerchandiseTotalFils, 1000);
  assert.equal(result.appliedDiscountCode, null);
  assert.deepEqual(result.items[0].options, [{
    productId: id(1), optionKey: '5g', quantity: 1, originalUnitPriceFils: 1001,
  }]);
  assert.equal(JSON.stringify(result).includes('available_options'), false);
});

test('missing, disabled, unavailable products and removed or inherited options fail closed', () => {
  const data = fixtures();
  data.products.delete(id(1));
  fails(() => quote([product], data), 'productMissing');
  for (const key of ['status', 'availability']) {
    const data = fixtures();
    for (const value of [false, undefined]) {
      data.products.get(id(1))[key] = value;
      fails(() => quote([product], data), 'productUnavailable');
    }
  }
  for (const optionKey of ['removed', 'toString', '__proto__']) {
    fails(() => quote([{ ...product, optionKey }]), 'optionInvalid');
  }
});

test('absent, disabled, expired and invalid-expiry option discounts use original prices', () => {
  for (const discount of [undefined, { percentage: 50, isActive: false },
    { percentage: 50, isActive: true, expiresAt: new Date(now) },
    { percentage: 50, isActive: true, expiresAt: new Date(NaN) }]) {
    const data = fixtures();
    data.products.get(id(1)).optionDiscounts['5g'] = discount;
    const line = quote([product], data).items[0];
    assert.equal(line.effectiveUnitPriceFils, 1001);
    assert.equal(line.discount, null);
  }
});

test('bundle pricing ignores individual discounts, then multiplies fixed-discount bundle price', () => {
  const result = quote([bundle]);
  assert.equal(result.items[0].originalUnitPriceFils, 2002);
  assert.equal(result.items[0].originalLineTotalFils, 4004);
  assert.equal(result.items[0].effectiveUnitPriceFils, 1500);
  assert.equal(result.items[0].discount.amountFils, 502);
  assert.equal(result.items[0].lineTotalFils, 3000);
  assert.equal(result.items[0].options[0].originalUnitPriceFils, 1001);
  const data = fixtures();
  data.products.get(id(1)).available_options['5g'] = 1500;
  assert.equal(quote([bundle], data).finalMerchandiseTotalFils, 4996);
});

test('deleted, disabled and expired offers and invalid bundle contents are rejected', () => {
  const cases = [
    ['offerMissing', (d) => d.offers.clear()],
    ['offerUnavailable', (d) => { d.offers.get(id(2)).isActive = false; }],
    ['offerExpired', (d) => { d.offers.get(id(2)).expiresAt = new Date(now); }],
    ['offerExpired', (d) => { d.offers.get(id(2)).expiresAt = new Date(NaN); }],
    ['productMissing', (d) => d.products.clear()],
    ['productUnavailable', (d) => { d.products.get(id(1)).availability = false; }],
    ['productUnavailable', (d) => { d.products.get(id(1)).status = false; }],
    ['optionInvalid', (d) => { delete d.products.get(id(1)).available_options['5g']; }],
    ['discountTooLarge', (d) => { d.offers.get(id(2)).discountFils = 2002; }],
    ['discountTooLarge', (d) => { d.offers.get(id(2)).discountFils = 2003; }],
    ['quantityInvalid', (d) => { d.offers.get(id(2)).items[0].quantity = 0; }],
    ['offerInvalid', (d) => { d.offers.get(id(2)).items = []; }],
  ];
  for (const [code, change] of cases) {
    const data = fixtures();
    change(data);
    fails(() => quote([bundle], data), code);
  }
});

test('percentage and fixed codes apply to discounted merchandise including bundles', () => {
  const data = fixtures();
  let result = quote([product, bundle], data, ' save ');
  assert.equal(result.merchandiseSubtotalFils, 4000);
  assert.equal(result.discountAmountFils, 1000);
  assert.equal(result.finalMerchandiseTotalFils, 3000);
  assert.equal(result.appliedDiscountCode.code, 'SAVE');
  data.discountCode.type = 'fixed';
  data.discountCode.value = 725;
  result = quote([product, bundle], data, 'SAVE');
  assert.equal(result.finalMerchandiseTotalFils, 3275);
  data.discountCode.minimumSubtotalFils = 4000;
  assert.equal(quote([product, bundle], data, 'SAVE').discountAmountFils, 725);
  data.discountCode.minimumSubtotalFils++;
  result = quote([product, bundle], data, 'SAVE');
  assert.deepEqual(result.pendingDiscountCode, {
    code: 'SAVE', type: 'fixed', value: 725,
    minimumSubtotalFils: 4001, remainingSubtotalFils: 1,
  });
  assert.equal(result.appliedDiscountCode, null);
  assert.equal(result.discountAmountFils, 0);
  assert.equal(result.finalMerchandiseTotalFils, 4000);
});

test('minimum-spend codes remain pending and automatically apply or revert on subsequent bill checks', () => {
  for (const type of ['fixed', 'percentage']) {
    const data = fixtures();
    Object.assign(data.discountCode, { type, value: type === 'fixed' ? 200 : 20, minimumSubtotalFils: 1500 });
    let result = quote([product], data, 'SAVE');
    assert.equal(result.pendingDiscountCode.remainingSubtotalFils, 500);
    assert.equal(result.pendingDiscountCode.type, type);
    assert.equal(result.appliedDiscountCode, null);
    assert.equal(result.finalMerchandiseTotalFils, 1000);
    // Same selection and code, updated authoritative store prices.
    data.products.get(id(1)).available_options['5g'] = 1500;
    result = quote([product], data, 'SAVE');
    assert.equal(result.merchandiseSubtotalFils, 1500);
    assert.equal(result.pendingDiscountCode, null);
    assert.equal(result.appliedDiscountCode.code, 'SAVE');
    assert.equal(result.discountAmountFils, type === 'fixed' ? 200 : 300);
    data.products.get(id(1)).available_options['5g'] = 2000;
    assert.equal(quote([product], data, 'SAVE').pendingDiscountCode, null);
    data.products.get(id(1)).available_options['5g'] = 1001;
    result = quote([product], data, 'SAVE');
    assert.equal(result.pendingDiscountCode.remainingSubtotalFils, 500);
    assert.equal(result.discountAmountFils, 0);
    data.discountCode.isActive = false;
    fails(() => quote([product], data, 'SAVE'), 'codeDisabled');
    data.discountCode.isActive = true;
    data.discountCode.expiresAt = new Date(now);
    fails(() => quote([product], data, 'SAVE'), 'codeExpired');
  }
});

test('code eligibility rejects invalid, missing, disabled, expired and nonpositive-payable combinations', () => {
  for (const [code, change] of [
    ['codeNotFound', (d) => { d.discountCode = null; }],
    ['codeDisabled', (d) => { d.discountCode.isActive = false; }],
    ['codeExpired', (d) => { d.discountCode.expiresAt = new Date(now); }],
    ['codeExpired', (d) => { d.discountCode.expiresAt = new Date(NaN); }],
    ['codeInvalid', (d) => { d.discountCode.type = 'unsupported'; }],
    ['codeInvalid', (d) => { d.discountCode.value = -1; }],
    ['totalInvalid', (d) => { d.discountCode.value = 100; }],
    ['totalInvalid', (d) => { d.discountCode.type = 'fixed'; d.discountCode.value = 1001; }],
  ]) {
    const data = fixtures();
    change(data);
    fails(() => quote([product], data, 'SAVE'), code);
  }
});

test('strict request parsing rejects price manipulation, malformed identifiers, quantities and oversized carts', () => {
  for (const quantity of [0, -1, 101, 1.5, '2', null, NaN, Infinity, Number.MAX_SAFE_INTEGER]) {
    fails(() => parseCartQuotation({ items: [{ ...product, quantity }] }), 'invalidRequest');
  }
  for (const input of [
    { items: [{ ...product, price: 1 }] }, { items: [product], total: 1 },
    { items: [{ ...bundle, discountFils: 1 }] }, { items: [{ ...product, productId: 'bad' }] },
    { items: [{ ...bundle, offerId: 'bad' }] }, { items: [{ ...product, optionKey: '' }] },
    { items: [{ ...product, type: 'unknown' }] }, { items: [] },
    { items: Array(51).fill(product) }, { items: Array(11).fill({ ...product, quantity: 100 }) },
    { items: [product], discountCode: ['SAVE', 'OTHER'] }, { items: [product], discountCode: '' },
    { items: [product], discountCode: 'x'.repeat(101) },
  ]) fails(() => parseCartQuotation(input), 'invalidRequest');
  assert.equal(parseCartQuotation({ items: [product], discountCode: ' save ' }).discountCode, 'SAVE');
});

test('unsafe prices, line and subtotal overflow and zero merchandise fail closed', () => {
  for (const price of [-1, 1.5, NaN, Number.MAX_SAFE_INTEGER + 1, Number.MAX_SAFE_INTEGER, 0]) {
    const data = fixtures();
    data.products.get(id(1)).available_options['5g'] = price;
    data.products.get(id(1)).optionDiscounts = {};
    assert.throws(() => quote([product], data));
  }
  const data = fixtures();
  data.products.get(id(1)).available_options['5g'] = Number.MAX_SAFE_INTEGER;
  data.products.get(id(1)).optionDiscounts = {};
  fails(() => quote([{ ...product, quantity: 1 }, { ...product, quantity: 1 }], data), 'totalInvalid');
});

test('an unrepresentable original line total does not invalidate an otherwise safe discounted quotation', () => {
  const data = fixtures();
  data.products.get(id(1)).available_options['5g'] = Number.MAX_SAFE_INTEGER;
  data.products.get(id(1)).optionDiscounts['5g'].percentage = 99;
  const result = quote([product], data);
  assert.equal(result.items[0].originalLineTotalFils, undefined);
  assert.equal(Number.isSafeInteger(result.items[0].lineTotalFils), true);
});

test('code percentage rounding is exact at safe-integer boundaries', () => {
  const data = fixtures();
  for (const subtotal of [3, 101, 1001, Number.MAX_SAFE_INTEGER]) {
    for (const value of [1, 25, 50, 99]) {
      data.discountCode.value = value;
      const expected = Number((BigInt(subtotal) * BigInt(value) + 50n) / 100n);
      if (expected === subtotal) fails(() => evaluateCartDiscount(data.discountCode, subtotal, now), 'totalInvalid');
      else assert.equal(evaluateCartDiscount(data.discountCode, subtotal, now).discountAmountFils, expected);
    }
  }
});

test('HTTP body limits count actual UTF-8 bytes without trusting Content-Length', async () => {
  const request = (body, headers) => new Request('http://localhost/api/cart/quote', { method: 'POST', body, headers });
  assert.deepEqual(await readCartQuotationJson(request('{"items":[]}')), { items: [] });
  for (const body of ['{', '{"x":"\\ud800"} trailing']) {
    await assert.rejects(readCartQuotationJson(request(body)), (e) => e.status === 400);
  }
  await assert.rejects(readCartQuotationJson(request(' '.repeat(maxCartBodyBytes + 1))), (e) => e.status === 413);
  await assert.rejects(readCartQuotationJson(request('é'.repeat(maxCartBodyBytes / 2 + 1), { 'content-length': '1' })), (e) => e.status === 413);
  await assert.rejects(readCartQuotationJson(request('{}', { 'content-length': String(maxCartBodyBytes + 1) })), (e) => e.status === 413);
});
