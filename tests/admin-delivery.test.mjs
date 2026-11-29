import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import { NextRequest } from 'next/server.js';
import { ADMIN_COOKIE, adminSessionToken } from '../lib/admin-auth.ts';
import { adminIdentity, adminUserFixture } from './helpers/admin-user-fixture.mjs';
import DeliveryCity from '../models/DeliveryCity.ts';
import DeliverySettings from '../models/DeliverySettings.ts';
import { defaultDeliverySettings } from '../data/delivery.ts';

test('delivery admin API protects CRUD and settings, prevents duplicates and preserves city identity', async (t) => {
  adminUserFixture(t);
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/delivery_test';
  const cities = await import('../app/api/admin/delivery-cities/route.ts');
  const city = await import('../app/api/admin/delivery-cities/[id]/route.ts');
  const settings = await import('../app/api/admin/delivery-settings/route.ts');
  const records = new Map();
  let storedSettings = null;
  const connection = t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(DeliveryCity, 'init', async () => DeliveryCity);
  t.mock.method(DeliveryCity, 'find', () => ({ sort: async () => [...records.values()].map((entry) => DeliveryCity.hydrate(entry)) }));
  t.mock.method(DeliveryCity, 'findById', async (id) => records.has(id) ? DeliveryCity.hydrate(records.get(id)) : null);
  t.mock.method(DeliveryCity, 'findByIdAndDelete', async (id) => {
    const entry = records.get(id); records.delete(id); return entry;
  });
  t.mock.method(DeliveryCity.prototype, 'save', async function () {
    await this.validate();
    const id = this._id.toString();
    if ([...records].some(([key, entry]) => key !== id && entry.identifier === this.identifier)) {
      throw Object.assign(new Error('duplicate'), { code: 11000 });
    }
    records.set(id, this.toObject());
    return this;
  });
  t.mock.method(DeliverySettings, 'findById', async () => storedSettings && DeliverySettings.hydrate(storedSettings));
  t.mock.method(DeliverySettings.prototype, 'save', async function () {
    await this.validate(); storedSettings = this.toObject(); return this;
  });
  async function request(method, resource = 'cities', id, body, authenticated = true) {
    const req = new NextRequest('http://localhost/api/admin/delivery-' + resource, {
      method, headers: authenticated ? { cookie: ADMIN_COOKIE + '=' + await adminSessionToken(adminIdentity) } : {},
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const response = resource === 'settings' ? await settings[method](req)
      : id ? await city[method](req, { params: Promise.resolve({ id }) }) : await cities[method](req);
    return { status: response.status, body: await response.json() };
  }
  const input = { identifier: ' AMMAN ', name: { en: 'Amman', ar: 'عمّان' }, feeFils: 2501, isActive: true };
  for (const [method, resource, id] of [
    ['GET', 'cities'], ['POST', 'cities'], ['GET', 'cities', 'bad'],
    ['PUT', 'cities', 'bad'], ['DELETE', 'cities', 'bad'], ['GET', 'settings'], ['PUT', 'settings'],
  ]) assert.equal((await request(method, resource, id, undefined, false)).status, 401);
  assert.equal(connection.mock.callCount(), 0);
  assert.equal((await request('GET', 'cities', 'bad')).status, 400);
  assert.equal((await request('POST', 'cities', undefined, { ...input, feeFils: 2.5 })).status, 400);
  const created = await request('POST', 'cities', undefined, input);
  assert.equal(created.status, 201);
  const entry = created.body.city;
  assert.equal(entry.identifier, 'amman');
  assert.equal((await request('POST', 'cities', undefined, { ...input, identifier: 'amman' })).status, 409);
  assert.equal((await request('GET')).body.cities.length, 1);
  assert.deepEqual((await request('GET', 'cities', entry._id)).body.city, entry);
  assert.equal((await request('PUT', 'cities', entry._id, { ...input, identifier: 'irbid' })).body.code, 'identifierImmutable');
  const edited = { ...input, name: { en: 'Amman city', ar: 'مدينة عمّان' }, feeFils: 0, isActive: false };
  const updated = await request('PUT', 'cities', entry._id, edited);
  assert.equal(updated.body.city.isActive, false);
  assert.equal(updated.body.city.feeFils, 0);
  assert.equal(updated.body.city.name.ar, edited.name.ar);
  assert.equal((await request('PUT', 'cities', entry._id, { ...edited, isActive: true })).body.city.isActive, true);
  assert.equal((await request('DELETE', 'cities', entry._id)).body.deleted, true);
  assert.equal((await request('GET', 'cities', entry._id)).status, 404);
  assert.equal((await request('DELETE', 'cities', entry._id)).status, 404);
  assert.deepEqual((await request('GET', 'settings')).body.settings, defaultDeliverySettings());
  const config = { ...defaultDeliverySettings(), freeDeliveryEnabled: true, freeDeliveryThresholdFils: 10001 };
  assert.equal((await request('PUT', 'settings', undefined, config)).status, 200);
  assert.deepEqual((await request('GET', 'settings')).body.settings, config);
  assert.equal(storedSettings._id, 'global');
  assert.equal((await request('PUT', 'settings', undefined, { ...config, pickupEnabled: true })).status, 400);
  assert.equal((await request('PUT', 'settings', undefined, { ...config, freeDeliveryThresholdFils: 1.5 })).status, 400);
  const pickup = { ...config, pickupEnabled: true, pickupLocation: {
    name: { en: 'Store', ar: 'المتجر' }, address: { en: 'Amman', ar: 'عمّان' }, instructions: { en: '', ar: '' },
  } };
  assert.equal((await request('PUT', 'settings', undefined, pickup)).status, 200);
  assert.deepEqual((await request('GET', 'settings')).body.settings, pickup);
  assert.equal((await request('PUT', 'settings', undefined, { ...pickup, pickupEnabled: false })).status, 200);
  assert.equal(storedSettings.pickupEnabled, false);
  const malformed = new NextRequest('http://localhost/api/admin/delivery-cities', {
    method: 'POST', headers: { cookie: ADMIN_COOKIE + '=' + await adminSessionToken(adminIdentity) }, body: '{',
  });
  assert.equal((await cities.POST(malformed)).status, 400);
  t.mock.method(DeliverySettings.prototype, 'save', async () => {
    throw new mongoose.Error.VersionError(new DeliverySettings(), 0, ['pickupEnabled']);
  });
  assert.equal((await request('PUT', 'settings', undefined, config)).body.code, 'conflict');
  t.mock.method(DeliverySettings.prototype, 'save', async () => {
    throw Object.assign(new Error('duplicate singleton'), { code: 11000 });
  });
  assert.equal((await request('PUT', 'settings', undefined, config)).body.code, 'conflict');
  t.mock.method(DeliverySettings.prototype, 'save', async () => { throw new Error('private database error'); });
  const failed = await request('PUT', 'settings', undefined, config);
  assert.equal(failed.status, 500);
  assert.doesNotMatch(JSON.stringify(failed.body), /private database error/);
});
