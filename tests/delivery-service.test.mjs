import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import DeliveryCity from '../models/DeliveryCity.ts';
import DeliverySettings from '../models/DeliverySettings.ts';
import { defaultDeliverySettings } from '../data/delivery.ts';

test('server delivery resolution uses current active cities, discounted thresholds and pickup availability', async (t) => {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/delivery_test';
  const { resolveDelivery } = await import('../lib/delivery-service.ts');
  const { getPublicDeliveryConfig } = await import('../lib/delivery-config.ts');
  t.mock.method(mongoose, 'connect', async () => mongoose);
  let config = defaultDeliverySettings();
  let feeFils = 2501;
  let active = true;
  const cityId = '000000000000000000000101';
  t.mock.method(DeliverySettings, 'findById', async () => new DeliverySettings(config));
  t.mock.method(DeliveryCity, 'findOne', async (filter) => {
    assert.deepEqual(filter, { _id: filter._id, isActive: true });
    return filter._id === cityId && active
      ? new DeliveryCity({ _id: cityId, name: { en: 'Amman', ar: 'عمّان' }, feeFils, isActive: true }) : null;
  });
  const selection = { method: 'DELIVERY', cityIdentifier: cityId };
  assert.equal((await resolveDelivery(selection, 50000)).feeFils, 2501);
  feeFils = 3001;
  assert.equal((await resolveDelivery(selection, 0)).feeFils, 3001);
  config = { ...config, freeDeliveryEnabled: true, freeDeliveryThresholdFils: 10001 };
  assert.equal((await resolveDelivery(selection, 10000)).feeFils, 3001);
  assert.equal((await resolveDelivery(selection, 10001)).feeFils, 0);
  assert.equal((await resolveDelivery(selection, 10002)).freeDeliveryApplied, true);
  // The pre-discount subtotal might qualify; the supplied authoritative discounted subtotal does not.
  assert.equal((await resolveDelivery(selection, 9000)).freeDeliveryApplied, false);
  config.freeDeliveryThresholdFils = 0;
  assert.equal((await resolveDelivery(selection, 0)).feeFils, 0);
  config.freeDeliveryEnabled = false;
  feeFils = 0;
  assert.equal((await resolveDelivery(selection, 0)).freeDeliveryApplied, false);
  active = false;
  await assert.rejects(resolveDelivery(selection, 100000), /cityUnavailable/);
  active = true;
  await assert.rejects(resolveDelivery({ ...selection, cityIdentifier: 'f'.repeat(24) }, 0), /cityUnavailable/);
  await assert.rejects(resolveDelivery({ ...selection, feeFils: 0 }, 0));
  await assert.rejects(resolveDelivery({ method: 'CARD' }, 0));
  for (const amount of [-1, 1.5, Infinity, Number.MAX_SAFE_INTEGER + 1, '1000']) {
    await assert.rejects(resolveDelivery(selection, amount), /amountInvalid/);
  }
  await assert.rejects(resolveDelivery({ method: 'PICKUP' }, 10000), /pickupDisabled/);
  config.pickupEnabled = true;
  config.pickupLocation = {
    name: { en: 'Store', ar: 'المتجر' }, address: { en: 'Amman', ar: 'عمّان' },
    instructions: { en: 'Call us', ar: 'اتصل بنا' },
  };
  assert.deepEqual(await resolveDelivery({ method: 'PICKUP' }, 0), {
    method: 'PICKUP', feeFils: 0, freeDeliveryApplied: false, pickupLocation: config.pickupLocation,
  });

  let projected = '';
  t.mock.method(DeliveryCity, 'find', (filter) => {
    assert.deepEqual(filter, { isActive: true });
    return { select(projection) { projected = projection; return this; }, sort: async () => active ? [{
      name: { en: 'Amman', ar: 'عمّان' }, feeFils, _id: cityId, __v: 5,
    }] : [] };
  });
  let publicConfig = await getPublicDeliveryConfig();
  assert.equal(projected, 'name feeFils');
  assert.equal(publicConfig.cities[0].identifier, cityId);
  assert.deepEqual(Object.keys(publicConfig.cities[0]).sort(), ['feeFils', 'identifier', 'name']);
  assert.deepEqual(publicConfig.pickupLocation, config.pickupLocation);
  assert.equal(publicConfig.freeDeliveryThresholdFils, null);
  active = false;
  config.pickupEnabled = false;
  config.freeDeliveryEnabled = true;
  publicConfig = await getPublicDeliveryConfig();
  assert.equal(publicConfig.cities.length, 0);
  assert.equal(publicConfig.pickupLocation, null);
  assert.equal(publicConfig.freeDeliveryThresholdFils, 0);
});
