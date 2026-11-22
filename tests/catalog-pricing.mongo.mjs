import assert from 'node:assert/strict';
import test from 'node:test';
import { MongoClient } from 'mongodb';
import { effectiveCatalogOptions } from '../lib/catalog-option-pricing.ts';
import { calculateOptionPrice } from '../utils/option-pricing.ts';

test('MongoDB catalog prices agree with storefront prices for every option', async () => {
  const now = new Date('2026-01-01T12:00:00Z');
  const discounts = {
    half: { percentage: 50, isActive: true, expiresAt: null },
    disabled: { percentage: 25, isActive: false },
    expired: { percentage: 75, isActive: true, expiresAt: now },
    future: { percentage: 99, isActive: true, expiresAt: new Date(now.getTime() + 1) },
  };
  const fixtures = [0, 1, 49, 50, 51, 101, 1235, Number.MAX_SAFE_INTEGER].map(price => ({
    price,
    available_options: Object.fromEntries(['regular', ...Object.keys(discounts)].map(key => [key, price])),
    optionDiscounts: discounts,
  }));
  fixtures.push({ price: 75, available_options: { legacy: 75 } });

  const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
  try {
    // $documents supplies all inputs in memory. No collection is required.
    const rows = await client.db().aggregate([
      { $documents: fixtures },
      { $project: { price: 1, prices: effectiveCatalogOptions(now) } },
    ]).toArray();
    assert.equal(rows.length, fixtures.length);
    for (const [index, row] of rows.entries()) {
      const expected = Object.entries(fixtures[index].available_options).map(([k, original]) => ({
        k, v: calculateOptionPrice(original, discounts[k], now.getTime()).finalPrice,
      }));
      assert.deepEqual(row.prices, expected);
    }
  } finally {
    await client.close();
  }
});
