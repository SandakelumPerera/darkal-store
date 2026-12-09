import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import Product from '../../models/Product.ts';
import BundleOffer from '../../models/BundleOffer.ts';
import DiscountCode from '../../models/DiscountCode.ts';
import DeliveryCity from '../../models/DeliveryCity.ts';
import DeliverySettings from '../../models/DeliverySettings.ts';
import { defaultDeliverySettings } from '../../data/delivery.ts';
import { POST } from '../../app/api/cart/quote/route.ts';
import { catalogImage } from './catalog-image-fixture.mjs';

const id = (value) => String(value).padStart(24, '0');
export const productSelection = { type: 'product', productId: id(1), optionKey: 'small', quantity: 2 };
export const bundleSelection = { type: 'bundle', offerId: id(2), quantity: 1 };
export const ammanId = id(101);
export const irbidId = id(102);
export const deliverySelection = { method: 'DELIVERY', cityIdentifier: ammanId };
export const deliveryRequest = () => ({
  items: [productSelection, bundleSelection], discountCode: 'SAVE', fulfillment: deliverySelection,
});

export function cartDeliveryFixture(t) {
  process.env.MONGODB_URI ??= 'mongodb://127.0.0.1:27017/cart_delivery_test';
  const previousSecret = process.env.QUOTATION_SIGNING_SECRET;
  process.env.QUOTATION_SIGNING_SECRET = 'test-only-quotation-secret-with-at-least-32-bytes';
  t.after(() => {
    if (previousSecret === undefined) delete process.env.QUOTATION_SIGNING_SECRET;
    else process.env.QUOTATION_SIGNING_SECRET = previousSecret;
  });
  const now = Date.now();
  const state = {
    product: {
      _id: id(1), availability: true, status: true, available_options: { small: 2001 },
      optionDiscounts: { small: { percentage: 25, isActive: true, expiresAt: new Date(now + 3600000) } },
      name: { en: 'Pepper', ar: 'فلفل' }, images: [], privateField: 'never-expose',
    },
    offer: {
      _id: id(2), items: [{ productId: id(1), optionKey: 'small', quantity: 2 }],
      discountFils: 1000, isActive: true, expiresAt: new Date(now + 3600000),
      title: { en: 'Bundle', ar: 'باقة' }, image: catalogImage('/bundle.webp'),
    },
    code: {
      code: 'SAVE', type: 'percentage', value: 25, minimumSubtotalFils: 0,
      isActive: true, expiresAt: new Date(now + 3600000),
    },
    settings: {
      ...defaultDeliverySettings(), pickupEnabled: true,
      pickupLocation: {
        name: { en: 'Store', ar: 'المتجر' }, address: { en: 'Amman', ar: 'عمّان' },
        instructions: { en: '', ar: '' },
      },
    },
    cities: new Map([
      ['amman', { _id: ammanId, name: { en: 'Amman', ar: 'عمّان' }, feeFils: 1501, isActive: true }],
      ['irbid', { _id: irbidId, name: { en: 'Irbid', ar: 'إربد' }, feeFils: 2501, isActive: true }],
    ]),
    reads: { products: 0, cities: 0, settings: 0 },
  };
  t.mock.method(mongoose, 'connect', async () => mongoose);
  t.mock.method(Product, 'find', () => ({ select: async () => {
    state.reads.products++;
    return [Product.hydrate(state.product)];
  } }));
  t.mock.method(BundleOffer, 'find', () => ({ select: async () => [BundleOffer.hydrate(state.offer)] }));
  t.mock.method(DiscountCode, 'findOne', () => ({ select: async () => DiscountCode.hydrate(state.code) }));
  t.mock.method(DeliverySettings, 'findById', async (key) => {
    assert.equal(key, 'global');
    state.reads.settings++;
    return new DeliverySettings(state.settings);
  });
  t.mock.method(DeliveryCity, 'findOne', async (filter) => {
    state.reads.cities++;
    assert.equal(filter.isActive, true);
    const city = [...state.cities.values()].find(entry => entry._id === filter._id);
    return city?.isActive ? new DeliveryCity(city) : null;
  });
  state.send = async (input) => {
    const response = await POST(new Request('http://localhost/api/cart/quote', {
      method: 'POST', body: JSON.stringify(input),
    }));
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    return { status: response.status, body: await response.json() };
  };
  return state;
}
