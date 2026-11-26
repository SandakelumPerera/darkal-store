import assert from 'node:assert/strict';
import test from 'node:test';
import DeliveryCity from '../models/DeliveryCity.ts';
import DeliverySettings from '../models/DeliverySettings.ts';
import { defaultDeliverySettings } from '../data/delivery.ts';
import { deliveryCitySchema, deliverySettingsSchema } from '../lib/delivery-validation.ts';
import { cityDefaults, cityFormSchema, settingsDefaults, settingsFormSchema } from '../components/admin/delivery/delivery-form-schema.ts';

const city = { identifier: ' amman-west ', name: { en: ' Amman ', ar: ' عمّان ' }, feeFils: 2501, isActive: true };

test('cities normalize identifiers and names; monetary payloads must be safe non-negative integer fils', () => {
  assert.equal(deliveryCitySchema.parse(city).identifier, 'amman-west');
  assert.equal(deliveryCitySchema.parse(city).name.en, 'Amman');
  for (const feeFils of [-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, '2000', null]) {
    assert.equal(deliveryCitySchema.safeParse({ ...city, feeFils }).success, false);
  }
  for (const identifier of ['', 'amman west', '../amman', 'a'.repeat(65)]) {
    assert.equal(deliveryCitySchema.safeParse({ ...city, identifier }).success, false);
  }
  assert.equal(deliveryCitySchema.safeParse({ ...city, name: { en: 'Amman', ar: '' } }).success, false);
  assert.equal(deliveryCitySchema.safeParse({ ...city, feeFils: 0 }).success, true);
  assert.equal(deliveryCitySchema.safeParse({ ...city, isActive: 'false' }).success, false);
  assert.equal(deliveryCitySchema.safeParse({ ...city, adminOnly: true }).success, false);
});

test('forms convert decimal JOD strings exactly without rounding fractional fils', () => {
  const values = { ...cityDefaults(), ...city, feeFils: '2.501' };
  assert.equal(cityFormSchema.parse(values).feeFils, 2501);
  assert.equal(cityFormSchema.parse({ ...values, feeFils: '.001' }).feeFils, 1);
  for (const amount of ['', '-1', '1.0001', 'Infinity', '1e3', '9007199254740.992']) {
    assert.equal(cityFormSchema.safeParse({ ...values, feeFils: amount }).success, false);
  }
  const settings = settingsDefaults();
  assert.equal(settingsFormSchema.parse({ ...settings, freeDeliveryThresholdFils: '10.001' }).freeDeliveryThresholdFils, 10001);
  assert.equal(settingsFormSchema.safeParse({ ...settings, freeDeliveryThresholdFils: '-0.001' }).success, false);
  assert.equal(settingsFormSchema.safeParse({ ...settings, freeDeliveryThresholdFils: '1.1234' }).success, false);
});

test('settings require one bilingual pickup location only when enabled and allow optional instructions', () => {
  const values = defaultDeliverySettings();
  assert.equal(deliverySettingsSchema.safeParse(values).success, true);
  assert.equal(deliverySettingsSchema.safeParse({ ...values, pickupEnabled: true }).success, false);
  const pickup = { ...values, pickupEnabled: true, pickupLocation: {
    name: { en: 'Store', ar: 'المتجر' }, address: { en: 'Amman', ar: 'عمّان' },
  } };
  assert.deepEqual(deliverySettingsSchema.parse(pickup).pickupLocation.instructions, { en: '', ar: '' });
  for (const freeDeliveryThresholdFils of [-1, 0.001, Infinity, Number.MAX_SAFE_INTEGER + 1, '0']) {
    assert.equal(deliverySettingsSchema.safeParse({ ...values, freeDeliveryThresholdFils }).success, false);
  }
  assert.equal(deliverySettingsSchema.safeParse({ ...values, pickupLocations: [] }).success, false);
});

test('Mongoose enforces unique immutable city codes, monetary validation and singleton identity', async () => {
  const entry = new DeliveryCity(city);
  await entry.validate();
  assert.ok(DeliveryCity.schema.indexes().some(([keys, options]) => keys.identifier === 1 && options.unique));
  const hydrated = DeliveryCity.hydrate(entry.toObject());
  hydrated.identifier = 'changed';
  assert.equal(hydrated.identifier, 'amman-west');
  for (const feeFils of [-1, 1.1, Number.MAX_SAFE_INTEGER + 1]) {
    await assert.rejects(new DeliveryCity({ ...city, feeFils }).validate());
  }
  await new DeliverySettings(defaultDeliverySettings()).validate();
  await assert.rejects(new DeliverySettings({ ...defaultDeliverySettings(), _id: 'other' }).validate());
  await assert.rejects(new DeliverySettings({ ...defaultDeliverySettings(), pickupEnabled: true }).validate());
  await assert.rejects(new DeliverySettings({ ...defaultDeliverySettings(), freeDeliveryThresholdFils: 1.2 }).validate());
});
