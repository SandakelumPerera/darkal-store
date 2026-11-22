import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateOptionPrice, highestDiscountPercentage, parseOptionPriceInput, validPercentage } from '../utils/option-pricing.ts';

const now = Date.UTC(2026, 0, 1);
const discount = { percentage: 50, isActive: true, expiresAt: null };

test('admin prices round JOD to whole fils and retain the existing empty-input conversion', () => {
  assert.equal(parseOptionPriceInput('1.2345'), 1235);
  assert.equal(parseOptionPriceInput(''), 0);
  for (const input of ['abc', '1e20', 'Infinity', '-1']) {
    assert.equal(parseOptionPriceInput(input), undefined);
  }
});

test('only whole numeric percentages from 1 through 99 are eligible', () => {
  for (const value of [1, 50, 99]) assert.equal(validPercentage(value), true);
  for (const value of [0, 100, 1.5, NaN, '10', null]) {
    assert.equal(validPercentage(value), false);
    assert.equal(calculateOptionPrice(123, { ...discount, percentage: value }, now).finalPrice, 123);
  }
});

test('absent or disabled discounts keep the original price', () => {
  for (const entry of [undefined, { ...discount, isActive: false }]) {
    assert.deepEqual(calculateOptionPrice(101, entry, now), {
      originalPrice: 101, finalPrice: 101, discountAmount: 0,
      discountPercentage: 0, hasDiscount: false, expiresAt: null,
    });
  }
});

test('discounts expire at the exact deadline and expose it in milliseconds', () => {
  for (const offset of [-1, 0, 1]) {
    const price = calculateOptionPrice(101, { ...discount, expiresAt: new Date(now + offset) }, now);
    assert.equal(price.expiresAt, now + offset);
    assert.equal(price.hasDiscount, offset > 0);
    assert.equal(price.finalPrice, offset > 0 ? 50 : 101);
  }
  assert.equal(calculateOptionPrice(101, { ...discount, expiresAt: new Date(NaN) }, now).hasDiscount, false);
});

test('the highest active option percentage falls back as discounts expire', () => {
  const prices = [
    calculateOptionPrice(1200, { ...discount, percentage: 25, expiresAt: new Date(now + 2000) }, now),
    calculateOptionPrice(100, { ...discount, percentage: 50, expiresAt: new Date(now + 1000) }, now),
    calculateOptionPrice(1200, { ...discount, percentage: 75, isActive: false }, now),
    calculateOptionPrice(1200, { ...discount, percentage: 99, expiresAt: new Date(now) }, now),
  ];
  assert.equal(highestDiscountPercentage(prices, now), 50);
  assert.equal(highestDiscountPercentage(prices, now + 1000), 25);
  assert.equal(highestDiscountPercentage(prices, now + 2000), 0);
});

test('the discount amount rounds half up even at the largest safe price', () => {
  for (const original of [0, 1, 49, 50, 51, 101, 1250, Number.MAX_SAFE_INTEGER]) {
    for (const percentage of [1, 25, 50, 99]) {
      const amount = Number((BigInt(original) * BigInt(percentage) + 50n) / 100n);
      assert.deepEqual(calculateOptionPrice(original, { ...discount, percentage }, now), {
        originalPrice: original, finalPrice: original - amount, discountAmount: amount,
        discountPercentage: percentage, hasDiscount: true, expiresAt: null,
      });
    }
  }
});

test('invalid original prices throw even without a discount', () => {
  for (const price of [-1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => calculateOptionPrice(price), RangeError);
  }
});
