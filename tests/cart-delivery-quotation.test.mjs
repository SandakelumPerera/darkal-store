import assert from 'node:assert/strict';
import test from 'node:test';
import { ammanId, irbidId } from './helpers/cart-delivery-fixture.mjs';
import {
  cartDeliveryFixture, deliveryRequest, productSelection, bundleSelection,
} from './helpers/cart-delivery-fixture.mjs';

test('fulfillment quotes reuse option, bundle and percentage/fixed coupon pricing across cities', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = deliveryRequest();
  const result = await state.send(input);
  assert.equal(result.status, 200);
  const quote = result.body.quotation;
  assert.equal(quote.originalMerchandiseTotalFils, 8004);
  assert.equal(quote.items[0].effectiveUnitPriceFils, 1501);
  assert.equal(quote.items[1].effectiveUnitPriceFils, 3002);
  assert.equal(quote.merchandiseSubtotalFils, 6004);
  assert.equal(quote.appliedDiscountCode.discountAmountFils, 1501);
  assert.equal(quote.finalMerchandiseTotalFils, 4503);
  assert.equal(quote.merchandiseSavingsFils, 3501);
  assert.deepEqual(quote.fulfillment, {
    method: 'DELIVERY', city: { identifier: ammanId, name: { en: 'Amman', ar: 'عمّان' } },
    deliveryFeeFils: 1501, freeDeliveryEligible: false,
  });
  assert.equal(quote.finalPayableTotalFils, 6004);
  assert.equal(quote.currency, 'JOD');
  assert.ok(quote.acknowledgment.token);
  assert.equal(quote.acknowledgment.expiresAt - quote.acknowledgment.issuedAt, 300000);
  assert.doesNotMatch(JSON.stringify(quote), /privateField|never-expose|__v/);
  const irbid = await state.send({ ...input, fulfillment: { method: 'DELIVERY', cityIdentifier: irbidId } });
  assert.equal(irbid.body.quotation.fulfillment.deliveryFeeFils, 2501);
  assert.equal(irbid.body.quotation.finalPayableTotalFils, 7004);
  Object.assign(state.code, { type: 'fixed', value: 504 });
  const fixed = (await state.send(input)).body.quotation;
  assert.equal(fixed.discountAmountFils, 504);
  assert.equal(fixed.finalMerchandiseTotalFils, 5500);
  assert.equal(fixed.finalPayableTotalFils, 7001);
  state.code.minimumSubtotalFils = 6005;
  const pending = (await state.send(input)).body.quotation;
  assert.equal(pending.pendingDiscountCode.remainingSubtotalFils, 1);
  assert.equal(pending.discountAmountFils, 0);
  assert.equal(pending.finalPayableTotalFils, 7505);
});

test('free-delivery boundaries use merchandise after all discounts and read updated settings', async (t) => {
  const state = cartDeliveryFixture(t);
  state.settings.freeDeliveryEnabled = true;
  for (const [threshold, expectedFee] of [[4504, 1501], [4503, 0], [4502, 0], [0, 0]]) {
    state.settings.freeDeliveryThresholdFils = threshold;
    const result = await state.send(deliveryRequest());
    assert.equal(result.status, 200);
    assert.equal(result.body.quotation.fulfillment.deliveryFeeFils, expectedFee);
    assert.equal(result.body.quotation.fulfillment.freeDeliveryEligible, expectedFee === 0);
    assert.equal(result.body.quotation.finalPayableTotalFils, 4503 + expectedFee);
  }
  state.settings.freeDeliveryEnabled = false;
  assert.equal((await state.send(deliveryRequest())).body.quotation.fulfillment.deliveryFeeFils, 1501);
  assert.equal(state.reads.settings, 5);
  assert.equal(state.reads.cities, 5);
});

test('pickup costs zero while disabled pickup and invalid/disabled/deleted cities have structured errors', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = { ...deliveryRequest(), fulfillment: { method: 'PICKUP' } };
  const pickup = (await state.send(input)).body.quotation;
  assert.deepEqual(pickup.fulfillment, {
    method: 'PICKUP', city: null, deliveryFeeFils: 0, freeDeliveryEligible: false,
    pickupLocation: state.settings.pickupLocation,
  });
  assert.equal(pickup.finalPayableTotalFils, 4503);
  assert.equal(state.reads.cities, 0);
  state.settings.pickupEnabled = false;
  const disabled = await state.send(input);
  assert.equal(disabled.status, 422);
  assert.equal(disabled.body.code, 'pickupDisabled');
  assert.deepEqual(disabled.body.issues[0].path, ['fulfillment', 'method']);
  for (const identifier of ['f'.repeat(24), ammanId]) {
    state.cities.get('amman').isActive = false;
    state.settings.freeDeliveryEnabled = true;
    const result = await state.send({ ...input, fulfillment: { method: 'DELIVERY', cityIdentifier: identifier } });
    assert.equal(result.status, 422);
    assert.equal(result.body.code, 'cityUnavailable');
    assert.deepEqual(result.body.issues[0].path, ['fulfillment', 'cityIdentifier']);
  }
  state.cities.delete('amman');
  assert.equal((await state.send(deliveryRequest())).body.code, 'cityUnavailable');
});

test('legacy cart-only quotes remain identical, do not read delivery and require no signing key', async (t) => {
  const state = cartDeliveryFixture(t);
  delete process.env.QUOTATION_SIGNING_SECRET;
  const result = await state.send({ items: [productSelection, bundleSelection], discountCode: 'SAVE' });
  assert.equal(result.status, 200);
  assert.deepEqual(Object.keys(result.body.quotation).sort(), [
    'items', 'merchandiseSubtotalFils', 'appliedDiscountCode', 'pendingDiscountCode', 'discountAmountFils',
    'finalMerchandiseTotalFils', 'currency',
  ].sort());
  assert.equal(result.body.quotation.finalMerchandiseTotalFils, 4503);
  assert.equal(state.reads.cities, 0);
  assert.equal(state.reads.settings, 0);
  assert.equal((await state.send(deliveryRequest())).status, 503);
});

test('fulfillment rejects price manipulation and unsafe final totals', async (t) => {
  const state = cartDeliveryFixture(t);
  const input = deliveryRequest();
  for (const changes of [
    { deliveryFeeFils: 0 }, { finalPayableTotalFils: 1 }, { fulfillment: { ...input.fulfillment, feeFils: 0 } },
    { fulfillment: { method: 'DELIVERY' } }, { fulfillment: { method: 'CARD' } },
    { fulfillment: { method: 'PICKUP', cityIdentifier: ammanId } },
    { fulfillment: { method: 'DELIVERY', cityIdentifier: '../bad' } },
    { fulfillment: undefined, acknowledgment: 'fake' },
  ]) {
    const result = await state.send({ ...input, ...changes });
    assert.equal(result.status, 400);
    assert.ok(result.body.issues.length);
  }
  assert.equal(state.reads.products, 0);
  state.product.available_options.small = Number.MAX_SAFE_INTEGER;
  state.product.optionDiscounts = {};
  const huge = { items: [{ ...productSelection, quantity: 1 }], fulfillment: input.fulfillment };
  assert.equal((await state.send(huge)).body.code, 'totalInvalid');
  state.cities.get('amman').feeFils = 0;
  assert.equal((await state.send(huge)).body.quotation.finalPayableTotalFils, Number.MAX_SAFE_INTEGER);
  state.product.optionDiscounts = { small: { percentage: 99, isActive: true } };
  const discountedHuge = (await state.send({
    items: [productSelection], fulfillment: input.fulfillment,
  })).body.quotation;
  assert.equal(discountedHuge.originalMerchandiseTotalFils, null);
  assert.equal(discountedHuge.merchandiseSavingsFils, null);
  assert.equal(Number.isSafeInteger(discountedHuge.finalPayableTotalFils), true);
  assert.ok(discountedHuge.acknowledgment.token);
});
